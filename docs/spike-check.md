# Checking the spikes by hand

Done on 26 December 2026, on 90 days of GDELT files (27 September to 26 December).
A day is a spike when its article count is at least three times the usual swing above
the median of the previous 30 days.

## Real events

| Region | Day | Size | Headlines from that day |
| --- | --- | --- | --- |
| South China Sea | 16 and 17 November | 8.9× | ASEAN and China talk about a code of conduct |
| Ukraine Corridor | 12 and 13 October | 4.9×, 4.1× | An "energy ceasefire" announced by the US president, and disputes over it |
| Arctic Zone | 20 October | 4.2× | The EU unveils an Arctic security strategy |
| Arctic Zone | 14 October | 4.0× | US comments on oil exploration around Greenland |

The Taiwan Strait and the Red Sea had no day above three times. Their busiest days
still carried real news (a speech on reunification; attacks on tankers).

## What the check changed

The first pass showed large Arctic spikes on 26 October and 17 December that were not
events. Each was a single travel article, republished by dozens of local newspapers
over about seven hours, each adding its own name to the headline. A story now counts
once a day, whatever paper's name follows the headline. "Arctic Monkeys" is also no
longer read as the Arctic.

## What it does not fix

- Words are still matched, not meaning: a company or animal with "Arctic" in its name
  counts towards the Arctic.
- An article that only mentions a place in passing counts towards its region.
- Only English-language news is read.
