// timeToWords.js

function timeToWords(time) {
  const [hourStr, minuteStr] = time.split(':');
  const hour = parseInt(hourStr, 10);
  const minute = parseInt(minuteStr, 10);
  
  // Special cases
  if (hour === 0 && minute === 0) return 'midnight';
  if (hour === 12 && minute === 0) return 'noon';
  
  // Determine period (am/pm)
  const period = hour < 12 ? 'am' : 'pm';
  
  // Convert 24h to 12h format
  const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  
  // Convert hour to words
  const hourWord = numberToWords(hour12);
  
  // Handle minutes
  let minuteWord;
  if (minute === 0) {
    return `${hourWord} o'clock ${period}`;
  } else if (minute < 10) {
    minuteWord = `oh ${numberToWords(minute)}`;
  } else {
    minuteWord = numberToWords(minute);
  }
  
  return `${hourWord} ${minuteWord} ${period}`;
}

function numberToWords(num) {
  const ones = [
    '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'
  ];
  
  const teens = [
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
    'sixteen', 'seventeen', 'eighteen', 'nineteen'
  ];
  
  const tens = [
    '', '', 'twenty', 'thirty', 'forty', 'fifty'
  ];
  
  if (num < 10) {
    return ones[num];
  } else if (num >= 10 && num < 20) {
    return teens[num - 10];
  } else if (num >= 20 && num < 60) {
    const tensDigit = Math.floor(num / 10);
    const onesDigit = num % 10;
    
    if (onesDigit === 0) {
      return tens[tensDigit];
    } else {
      return `${tens[tensDigit]} ${ones[onesDigit]}`;
    }
  }
  
  return '';
}

// Test Suite
function runTests() {
  const tests = [
    { input: '00:00', expected: 'midnight' },
    { input: '00:12', expected: 'twelve twelve am' },
    { input: '01:00', expected: 'one o\'clock am' },
    { input: '06:01', expected: 'six oh one am' },
    { input: '06:10', expected: 'six ten am' },
    { input: '06:18', expected: 'six eighteen am' },
    { input: '06:30', expected: 'six thirty am' },
    { input: '10:34', expected: 'ten thirty four am' },
    { input: '12:00', expected: 'noon' },
    { input: '12:09', expected: 'twelve oh nine pm' },
    { input: '23:23', expected: 'eleven twenty three pm' },
    
    // Additional edge cases
    { input: '11:59', expected: 'eleven fifty nine am' },
    { input: '12:01', expected: 'twelve oh one pm' },
    { input: '13:00', expected: 'one o\'clock pm' },
    { input: '15:45', expected: 'three forty five pm' },
    { input: '00:01', expected: 'twelve oh one am' },
    { input: '23:59', expected: 'eleven fifty nine pm' },
    { input: '09:09', expected: 'nine oh nine am' },
    { input: '21:21', expected: 'nine twenty one pm' },
  ];
  
  let passed = 0;
  let failed = 0;
  
  console.log('Running tests...\n');
  
  tests.forEach((test, index) => {
    const result = timeToWords(test.input);
    const pass = result === test.expected;
    
    if (pass) {
      passed++;
      console.log(`✓ Test ${index + 1} passed: ${test.input} → "${result}"`);
    } else {
      failed++;
      console.log(`✗ Test ${index + 1} FAILED:`);
      console.log(`  Input:    ${test.input}`);
      console.log(`  Expected: "${test.expected}"`);
      console.log(`  Got:      "${result}"`);
    }
  });
  
  console.log(`\n${'='.repeat(50)}`);
  console.log(`Total: ${tests.length} tests`);
  console.log(`Passed: ${passed} ✓`);
  console.log(`Failed: ${failed} ✗`);
  console.log(`${'='.repeat(50)}`);
  
  return failed === 0;
}

// Export for use in other files (Node.js)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { timeToWords, runTests };
}

// Run tests if this file is executed directly
if (typeof require !== 'undefined' && require.main === module) {
  runTests();
}

// For browser testing
if (typeof window !== 'undefined') {
  window.timeToWords = timeToWords;
  window.runTests = runTests;
}