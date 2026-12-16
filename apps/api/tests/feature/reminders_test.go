package feature_test

import (
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/mail"
	"go.laravel.com/mailtest"
	"go.laravel.com/model"
	"go.laravel.com/queuetest"

	"app/database/factories"
	"app/jobs"
	"app/mails"
	"app/models"
	"app/tests"
)

func TestGenerateRemindersUsesEachUsersOwnOffsetsAndSkipsPastAndWithdrawn(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	now := client.Now()
	user := client.Create(factories.User, func(u *models.User) {
		u.RemindersEnabled = true
		u.ReminderOffsets = db.NewJSON([]int{720, 48, 24, 0})
	})
	disabled := client.Create(factories.User)
	if err := model.Update(client.Context(), &disabled, db.Values{"reminders_enabled": false}); err != nil {
		t.Fatal(err)
	}

	deadline := now.Add(48 * time.Hour)
	scholarship := createScholarship(t, client, "reminder-scheme", deadline)
	application := createApplication(t, client, &user, &scholarship)

	withdrawnScholarship := createScholarship(t, client, "withdrawn-scheme", deadline)
	withdrawn := createApplication(t, client, &user, &withdrawnScholarship)
	if err := model.Update(client.Context(), &withdrawn, db.Values{"status": string(models.ApplicationWithdrawn)}); err != nil {
		t.Fatal(err)
	}

	disabledScholarship := createScholarship(t, client, "disabled-scheme", deadline)
	disabledApplication := createApplication(t, client, &disabled, &disabledScholarship)

	client.Attempt(jobs.GenerateReminders{}).AssertSucceeded()

	if count := reminderCount(t, client, application.ID); count != 6 {
		t.Fatalf("expected 3 offsets x 2 channels, got %d reminders", count)
	}
	if count := reminderCount(t, client, application.ID, "channel", string(models.ChannelEmail)); count != 3 {
		t.Fatalf("expected 3 email reminders, got %d", count)
	}
	if count := reminderCount(t, client, application.ID, "channel", string(models.ChannelInApp)); count != 3 {
		t.Fatalf("expected 3 in-app reminders, got %d", count)
	}
	if count := reminderCount(t, client, withdrawn.ID); count != 0 {
		t.Fatalf("expected no reminders for a withdrawn application, got %d", count)
	}
	if count := reminderCount(t, client, disabledApplication.ID); count != 0 {
		t.Fatalf("expected no reminders for a user with reminders disabled, got %d", count)
	}

	client.Attempt(jobs.GenerateReminders{}).AssertSucceeded()

	if count := reminderCount(t, client, application.ID); count != 6 {
		t.Fatalf("expected generation to stay idempotent, got %d reminders", count)
	}
}

func TestGenerateRemindersAddsPushOnlyForUsersWithADeviceToken(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	now := client.Now()
	withDevice := client.Create(factories.User, func(u *models.User) {
		u.RemindersEnabled = true
		u.ReminderOffsets = db.NewJSON([]int{48, 24})
	})
	withoutDevice := client.Create(factories.User, func(u *models.User) {
		u.RemindersEnabled = true
		u.ReminderOffsets = db.NewJSON([]int{48, 24})
	})
	createPushToken(t, client, withDevice.ID, "expo-token-12345", models.PlatformAndroid)

	deadline := now.Add(7 * 24 * time.Hour)
	withDeviceScholarship := createScholarship(t, client, "device-scheme", deadline)
	withDeviceApplication := createApplication(t, client, &withDevice, &withDeviceScholarship)
	withoutDeviceScholarship := createScholarship(t, client, "no-device-scheme", deadline)
	withoutDeviceApplication := createApplication(t, client, &withoutDevice, &withoutDeviceScholarship)

	client.Attempt(jobs.GenerateReminders{}).AssertSucceeded()

	if count := reminderCount(t, client, withDeviceApplication.ID, "channel", string(models.ChannelPush)); count != 2 {
		t.Fatalf("expected 2 push reminders for a user with a device, got %d", count)
	}
	if count := reminderCount(t, client, withDeviceApplication.ID); count != 6 {
		t.Fatalf("expected 2 offsets x 3 channels, got %d reminders", count)
	}
	if count := reminderCount(t, client, withoutDeviceApplication.ID, "channel", string(models.ChannelPush)); count != 0 {
		t.Fatalf("expected no push reminders without a device token, got %d", count)
	}
	if count := reminderCount(t, client, withoutDeviceApplication.ID); count != 4 {
		t.Fatalf("expected 2 offsets x 2 channels, got %d reminders", count)
	}
}

func TestDispatchRemindersOnlyTakesDuePendingReminders(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	queued := queuetest.New(client)

	now := client.Now()
	user := client.Create(factories.User)
	scholarship := createScholarship(t, client, "dispatch-scheme", now.Add(48*time.Hour))
	application := createApplication(t, client, &user, &scholarship)

	due := createReminder(t, client, application.ID, now.Add(-time.Hour), models.ChannelEmail)
	future := createReminder(t, client, application.ID, now.Add(time.Hour), models.ChannelEmail)
	sent := createReminder(t, client, application.ID, now.Add(-2*time.Hour), models.ChannelEmail)
	if err := model.Update(client.Context(), &sent, db.Values{"status": string(models.ReminderSent)}); err != nil {
		t.Fatal(err)
	}
	claimed := createReminder(t, client, application.ID, now.Add(-3*time.Hour), models.ChannelEmail)
	if err := model.Update(client.Context(), &claimed, db.Values{"dispatched_at": now.Add(-3 * time.Hour)}); err != nil {
		t.Fatal(err)
	}

	client.Attempt(jobs.DispatchReminders{}).AssertSucceeded()

	queued.AssertPushedTimes[jobs.SendReminder](1)
	queued.AssertPushed(func(job queuetest.Job[jobs.SendReminder]) bool {
		return job.Job.ReminderID == due.ID
	})
	queued.AssertNotPushed(func(job queuetest.Job[jobs.SendReminder]) bool {
		return job.Job.ReminderID == future.ID ||
			job.Job.ReminderID == sent.ID ||
			job.Job.ReminderID == claimed.ID
	})
}

func TestSendReminderDeliversEmailAndMarksTheRowSent(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	emails := mailtest.New(client)

	now := client.Now()
	user := client.Create(factories.User)
	scholarship := createScholarship(t, client, "email-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelEmail)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	updated, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Status != models.ReminderSent {
		t.Fatalf("expected status sent, got %q", updated.Status)
	}
	if updated.SentAt == nil {
		t.Fatal("expected sent_at to be set")
	}
	if updated.Attempts != 1 {
		t.Fatalf("expected 1 attempt, got %d", updated.Attempts)
	}

	emails.AssertSent(func(m mails.DeadlineReminder, email *mail.Email) bool {
		return email.HasTo(user.Email) &&
			strings.Contains(email.Subject, scholarship.Name) &&
			strings.Contains(email.Text, "deadline")
	})
}

func TestSendReminderCreatesExactlyOneInAppNotification(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	emails := mailtest.New(client)

	now := client.Now()
	user := client.Create(factories.User)
	scholarship := createScholarship(t, client, "in-app-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelInApp)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	notifications, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(notifications) != 1 {
		t.Fatalf("expected exactly one notification, got %d", len(notifications))
	}
	if notifications[0].Kind != string(models.NotificationDeadline) {
		t.Fatalf("expected kind deadline, got %q", notifications[0].Kind)
	}
	if notifications[0].ReadAt != nil {
		t.Fatal("expected an unread notification")
	}

	emails.AssertNothingSent()
}

func TestAFailingSendIsRetriedAndOnlyFailsAfterThreeAttempts(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	client.Create(factories.User, func(u *models.User) {
		u.Email = "not-an-email"
	})
	user, err := model.Query[models.User]().WhereEq("email", "not-an-email").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	scholarship := createScholarship(t, client, "failing-scheme", client.Now().Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, client.Now(), models.ChannelEmail)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertReleasedAfter(time.Minute)

	first, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if first.Status != models.ReminderPending || first.Attempts != 1 {
		t.Fatalf("expected a pending reminder with 1 attempt, got status %q attempts %d", first.Status, first.Attempts)
	}

	if err := model.Update(client.Context(), &first, db.Values{"attempts": 2}); err != nil {
		t.Fatal(err)
	}

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertFailed()

	second, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if second.Status != models.ReminderFailed {
		t.Fatalf("expected status failed, got %q", second.Status)
	}
	if second.Attempts != 3 {
		t.Fatalf("expected 3 attempts, got %d", second.Attempts)
	}
	if second.Error == nil || *second.Error == "" {
		t.Fatal("expected the failure to be recorded")
	}
}

func TestRemindersReachTheUserEndToEnd(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	emails := mailtest.New(client)

	now := client.Now()
	user := client.Create(factories.User)
	scholarship := createScholarship(t, client, "end-to-end-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)

	client.Attempt(jobs.GenerateReminders{}).AssertSucceeded()

	pending, err := model.Query[models.Reminder]().
		WhereEq("user_application_id", application.ID).
		WhereEq("status", string(models.ReminderPending)).
		WhereEq("channel", string(models.ChannelEmail)).
		Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(pending) == 0 {
		t.Fatal("expected a pending email reminder after generation")
	}

	client.Travel(time.Hour)

	client.Attempt(jobs.DispatchReminders{}).AssertSucceeded()

	emails.AssertSentTimes[mails.DeadlineReminder](1)
	emails.AssertSent(func(m mails.DeadlineReminder, email *mail.Email) bool {
		return email.HasTo(user.Email) && strings.Contains(email.Subject, scholarship.Name)
	})
}

func createScholarship(t *testing.T, client *laraveltest.Client, slug string, deadline time.Time) models.Scholarship {
	t.Helper()

	scholarship := models.Scholarship{
		Slug:       slug,
		Name:       "Stipendium Hungaricum",
		Provider:   "Hungarian Government",
		Country:    "Hungary",
		Level:      models.LevelS1,
		Funding:    models.FundingFully,
		Status:     models.ScholarshipOpen,
		DeadlineAt: &deadline,
	}
	if err := model.Create(client.Context(), &scholarship); err != nil {
		t.Fatal(err)
	}

	return scholarship
}

func createApplication(t *testing.T, client *laraveltest.Client, user *models.User, scholarship *models.Scholarship) models.UserApplication {
	t.Helper()

	application := models.UserApplication{
		UserID:        user.ID,
		ScholarshipID: scholarship.ID,
		Status:        models.ApplicationResearching,
	}
	if err := model.Create(client.Context(), &application); err != nil {
		t.Fatal(err)
	}

	return application
}

func createReminder(t *testing.T, client *laraveltest.Client, applicationID int64, trigger time.Time, channel models.ReminderChannel) models.Reminder {
	t.Helper()

	reminder := models.Reminder{
		UserApplicationID: applicationID,
		TriggerAt:         trigger,
		Channel:           channel,
		Status:            models.ReminderPending,
	}
	if err := model.Create(client.Context(), &reminder); err != nil {
		t.Fatal(err)
	}

	return reminder
}

func reminderCount(t *testing.T, client *laraveltest.Client, applicationID int64, filters ...string) int {
	t.Helper()

	query := model.Query[models.Reminder]().WhereEq("user_application_id", applicationID)
	if len(filters) == 2 {
		query = query.WhereEq(filters[0], filters[1])
	}

	count, err := query.Count(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	return count
}
