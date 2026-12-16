package jobs_test

import (
	"testing"

	"app/jobs"
)

// TestSendReminderDeclaresItsRetryBudget pins the queue options that make the
// job's own retry accounting reachable.
//
// SendReminder releases itself after every failed delivery and marks the
// reminder failed on its third attempt. The worker stops calling Handle once
// the reserved attempt count exceeds Options.Tries, and a zero Tries means one
// attempt, so without JobOptions the second release is discarded: a single
// transient mail or push failure would leave the reminder pending forever.
func TestSendReminderDeclaresItsRetryBudget(t *testing.T) {
	tries := jobs.SendReminder{}.JobOptions().Tries

	if tries < 3 {
		t.Fatalf("SendReminder declares %d tries, but it releases itself up to 3 times, so the worker would abandon the reminder after the first failure", tries)
	}
}
