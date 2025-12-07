const fs = require('fs');
const path = require('path');

// Read the App.js file
const appJsPath = path.join(__dirname, 'App.js');
const appJsContent = fs.readFileSync(appJsPath, 'utf8');

// Stack to track open tags
const tagStack = [];
const lines = appJsContent.split('\n');

// Regex patterns
const openTagRegex = /<([A-Z][a-zA-Z.]*)(?:\s+[^>]*)?>/g;
const closeTagRegex = /<\/([A-Z][a-zA-Z.]*)>/g;

// Process each line
lines.forEach((line, lineNum) => {
  let openMatch;
  let closeMatch;
  
  // Find all open tags in the line
  while ((openMatch = openTagRegex.exec(line)) !== null) {
    const tagName = openMatch[1];
    // Skip self-closing tags
    if (!openMatch[0].endsWith('/>')) {
      tagStack.push({ name: tagName, line: lineNum + 1 });
    }
  }
  
  // Find all close tags in the line
  while ((closeMatch = closeTagRegex.exec(line)) !== null) {
    const tagName = closeMatch[1];
    
    // Find matching open tag
    let found = false;
    for (let i = tagStack.length - 1; i >= 0; i--) {
      if (tagStack[i].name === tagName) {
        tagStack.splice(i, 1);
        found = true;
        break;
      }
    }
    
    if (!found) {
      console.log(`Error at line ${lineNum + 1}: Closing tag </${tagName}> without matching opening tag`);
    }
  }
});

// Print remaining open tags
if (tagStack.length > 0) {
  console.log('\nUnclosed tags:');
  tagStack.forEach(tag => {
    console.log(`  <${tag.name}> opened at line ${tag.line} but never closed`);
  });
} else {
  console.log('All tags are properly closed!');
}
