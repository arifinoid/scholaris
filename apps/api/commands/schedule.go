package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/jobs"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Job(jobs.GenerateReminders{}).Daily().WithoutOverlapping()
	s.Job(jobs.DispatchReminders{}).EveryMinute().WithoutOverlapping()
	s.Job(jobs.DispatchScrapers{}).Hourly().WithoutOverlapping()
}
