# Can a retained transition reproduce its own output?

Rule: state-divergence
Symptom: identical commands yield a wrong score, position or goal signal, including a transient mismatch hidden by final agreement.
Action: Restore the snapshot just before the first impossible transition. Step once with its recorded input and diff the field values before investigating descendants.
Check: The recorded result must equal the local transition on the preceding retained state. Repeating from the reference seed must then match at every surviving step.

Keep two comparisons. The reference comparison tells you when the branches differ. The local comparison tells you whether an inherited error is just being carried forward. If one bad position makes four later states differ, but all four follow the transition rule, start with the first write. If another local check fails, keep it as another defect. An input disagreement and an impossible write can occur on the same frame.

Examples of hidden state to add before drawing broader conclusions are random-number position, fractional timers and entity ordering. Include them only when they affect the next step. A clean run on the toy fields says nothing about unrecorded state.
