Explanation of the Solution:
Key Logic:

Parse the input: Split time string and convert to integers
Handle special cases: midnight (00:00) and noon (12:00)
Determine period: Hours 0-11 are AM, 12-23 are PM
Convert to 12h format: Hour 0 becomes 12, hours 13-23 subtract 12
Convert numbers to words:

Single digits (0-9)
Teens (10-19)
Tens with ones (20-59)


Handle minute formatting:

If 00: use "o'clock"
If 01-09: use "oh" prefix
Otherwise: convert directly to words



Testing Strategy:

All provided examples
Edge cases (11:59 AM, 12:01 PM, 23:59 PM)
Boundary conditions (start/end of AM/PM)
Single digit minutes with "oh" prefix

The test suite provides clear output showing which tests pass or fail, making debugging easy!

***How to run:
Option 1: Node.js
node timeToWords.js

Option 2: Browser
Open the HTML file in a browser and click "Run All Tests"