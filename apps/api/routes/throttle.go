package routes

import "go.laravel.com/middleware"

// throttle returns a per-minute limit counted separately under bucket, so
// unrelated route groups keep their own count for the same client.
func throttle(max int, bucket string) middleware.Throttle {
	return middleware.ThrottlePerMinute(max).WithBucket(bucket)
}
