import { defineMultiTurnEval } from "./define.js";
import { instrumentEventsHarness } from "./harnesses/instrument-events.js";
import { InstrumentEventsNoInternalLeak, InstrumentEventsUXQuality } from "./scores.js";

defineMultiTurnEval({
  skill: "instrument-events",
  cases: "instrument-events",
  experiment: "instrument-events-multi-turn-v1",
  harness: instrumentEventsHarness,
  extraScores: [InstrumentEventsNoInternalLeak, InstrumentEventsUXQuality],
});
