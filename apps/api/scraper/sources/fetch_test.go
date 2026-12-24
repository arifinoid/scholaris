package sources

import (
	"testing"
	"time"
)

// slowestProviderConnect is the longest time a provider host was measured taking
// to accept a TCP connection: si.se and aminef.or.id both connected in ~19.6s and
// returned 200 at ~21s. The budgets below are pinned against that measurement
// because a ceiling that only just clears it records a live source as down —
// which is the regression this guards.
const (
	slowestProviderConnect = 20 * time.Second

	// margin is the headroom each budget keeps over what was measured.
	margin = 10 * time.Second
)

// TestTheFetchBudgetClearsTheSlowestProvider pins all three budgets. The connect
// budget must clear the slowest dial, the attempt budget must cover a connect
// plus the response that follows it, and the total must leave room for more than
// one attempt so a single slow response is retried rather than consuming the
// whole chain.
func TestTheFetchBudgetClearsTheSlowestProvider(t *testing.T) {
	if connectTimeout < slowestProviderConnect+margin {
		t.Errorf("connectTimeout %s leaves no margin over the %s a provider host was measured taking to accept a connection",
			connectTimeout, slowestProviderConnect)
	}

	if requestTimeout < connectTimeout+margin {
		t.Errorf("requestTimeout %s does not cover a %s connect plus a response", requestTimeout, connectTimeout)
	}

	if totalFetchTimeout < requestTimeout*2 {
		t.Errorf("totalFetchTimeout %s does not cover two attempts of %s", totalFetchTimeout, requestTimeout)
	}
}
