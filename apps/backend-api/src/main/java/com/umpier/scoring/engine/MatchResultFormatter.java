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
