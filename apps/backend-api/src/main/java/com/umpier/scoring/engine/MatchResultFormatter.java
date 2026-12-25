package com.umpier.scoring.engine;

public final class MatchResultFormatter {
    private MatchResultFormatter() {}

    public record Result(String resultType, String winnerTeamId, String summary) {}

    public static Result evaluateLimitedOvers(
            String teamAId, String teamAName, int teamARuns,
            String teamBId, String teamBName, int teamBRuns, int teamBWicketsLost,
            int maxWickets, int legalBallsRemaining
    ) {
        if (teamBRuns > teamARuns) {
            int wkRem = Math.max(0, maxWickets - teamBWicketsLost);
            String wkWord = wkRem == 1 ? "wicket" : "wickets";
            String bWord = legalBallsRemaining == 1 ? "ball" : "balls";
            return new Result("WICKETS", teamBId,
                    teamBName + " won by " + wkRem + " " + wkWord + " (" + legalBallsRemaining + " " + bWord + " left)");
        }
        if (teamARuns > teamBRuns) {
            int runDiff = teamARuns - teamBRuns;
            String rWord = runDiff == 1 ? "run" : "runs";
            return new Result("RUNS", teamAId, teamAName + " won by " + runDiff + " " + rWord);
        }
        return new Result("TIE", null, "Match tied");
    }

    public static boolean isFollowOnEligible(int teamFirstInningsRuns, int teamSecondInningsRuns, int minLead) {
        return (teamFirstInningsRuns - teamSecondInningsRuns) >= minLead;
    }
}
