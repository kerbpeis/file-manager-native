const fs = require('fs');
const path = require('path');

// Read the App.js file
const appJsPath = path.join(__dirname, 'App.js');
const appJsContent = fs.readFileSync(appJsPath, 'utf8');

// Function to check specific tags
function checkSpecificTags(content, tagsToCheck) {
  const lines = content.split('\n');
  const tagCounters = {};
  
  // Initialize counters
  tagsToCheck.forEach(tag => {
    tagCounters[tag] = { open: 0, close: 0 };
  });
  
  // Check each line
  lines.forEach((line, lineIndex) => {
    const lineNum = lineIndex + 1;
    
    // Check for each tag
    tagsToCheck.forEach(tag => {
      // Count open tags
      const openRegex = new RegExp(`<${tag}(?:\\s+[^>]*)?(?<!\\/)>`, 'g');
      const openMatches = line.match(openRegex) || [];
      tagCounters[tag].open += openMatches.length;
      
      // Count close tags
      const closeRegex = new RegExp(`<\\/${tag}>`, 'g');
      const closeMatches = line.match(closeRegex) || [];
      tagCounters[tag].close += closeMatches.length;
      
      // Log each occurrence
      if (openMatches.length > 0) {
        console.log(`Line ${lineNum}: Opening <${tag}> (${openMatches.length}x)`);
      }
      if (closeMatches.length > 0) {
        console.log(`Line ${lineNum}: Closing </${tag}> (${closeMatches.length}x)`);
      }
    });
  });
  
  // Print summary
  console.log('\nTag Count Summary:');
  Object.keys(tagCounters).forEach(tag => {
    const { open, close } = tagCounters[tag];
    console.log(`${tag}: ${open} open, ${close} close`);
    if (open !== close) {
      console.log(`  ❌ MISMATCH: ${open - close} more ${open > close ? 'open' : 'close'} tags`);
    }
  });
  
  return tagCounters;
}

// Check the tags mentioned in the error
const tagsToCheck = ['View', 'Animated.View'];
checkSpecificTags(appJsContent, tagsToCheck);
