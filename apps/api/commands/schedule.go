package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/jobs"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	// GenerateReminders only creates a row for a trigger that is still in the
	// future, so it has to run at least as often as DispatchReminders. On a
	// daily cadence a trigger that fell between two runs was never created and
	// its reminder was lost: a user who saved a scholarship an hour before the
	// deadline, after that day's run, got no reminder at all.
	s.Job(jobs.GenerateReminders{}).EveryMinute().WithoutOverlapping()
	s.Job(jobs.DispatchReminders{}).EveryMinute().WithoutOverlapping()
	s.Job(jobs.DispatchScrapers{}).Hourly().WithoutOverlapping()
}
