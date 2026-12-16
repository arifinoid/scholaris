package commands_test

import (
	"testing"
	"time"

	"go.laravel.com/cache"
	"go.laravel.com/schedule"

	"app/commands"
)

// TestReminderGenerationRunsEveryMinute pins the cadence that makes deadline
// reminders reachable.
//
// GenerateReminders creates a row only for a trigger that is still in the
// future, while DispatchReminders runs every minute. If generation runs less
// often than dispatch, a trigger that falls between two generation runs is
// never created and its reminder is silently lost: a user who saves a
// scholarship an hour before the deadline, after that day's run, would get no
// reminder at all.
func TestReminderGenerationRunsEveryMinute(t *testing.T) {
	s := schedule.New(schedule.Config{Cache: cache.New(cache.NewMemoryStore(), "")})
	commands.Schedule(t.Context(), s)

	listed, err := s.List(t.Context(), time.Now())
	if err != nil {
		t.Fatal(err)
	}

	expression := func(name string) string {
		t.Helper()

		for _, task := range listed {
			if task.Name == name {
				return task.Expression
			}
		}

		t.Fatalf("job %s is not registered on the schedule", name)
		return ""
	}

	if got := expression("jobs.GenerateReminders"); got != "* * * * *" {
		t.Errorf("GenerateReminders is scheduled as %q, want every minute (* * * * *)", got)
	}

	// Dispatch is what actually delivers, so generation must not lag behind it.
	if got := expression("jobs.DispatchReminders"); got != "* * * * *" {
		t.Errorf("DispatchReminders is scheduled as %q, want every minute (* * * * *)", got)
	}
}
