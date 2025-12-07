const fs = require('fs');
const path = require('path');

// Read the App.js file
const appJsPath = path.join(__dirname, 'App.js');
const appJsContent = fs.readFileSync(appJsPath, 'utf8');

// Function to check JSX structure
function checkJSXStructure(content) {
  // Remove comments
  let cleanedContent = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  
  // Stack to track open tags
  const tagStack = [];
  const lines = cleanedContent.split('\n');
  let errorFound = false;
  
  // Check each line
  lines.forEach((line, lineIndex) => {
    const lineNum = lineIndex + 1;
    
    // Find open tags (excluding self-closing and closing tags)
    const openTags = line.match(/<([A-Z]\w*(?:\.\w+)*)(?:\s+[^>]*)?(?<!\/)>/g) || [];
    
    // Find close tags
    const closeTags = line.match(/<\/([A-Z]\w*(?:\.\w+)*)>/g) || [];
    
    // Process open tags
    openTags.forEach(openTag => {
      // Extract tag name
      const tagName = openTag.match(/<([A-Z]\w*(?:\.\w+)*)/)[1];
      tagStack.push({ name: tagName, line: lineNum });
      console.log(`Line ${lineNum}: Opening <${tagName}>`);
    });
    
    // Process close tags
    closeTags.forEach(closeTag => {
      // Extract tag name
      const tagName = closeTag.match(/<\/([A-Z]\w*(?:\.\w+)*)>/)[1];
      
      // Find matching open tag
      const lastOpenTag = tagStack.pop();
      
      if (!lastOpenTag) {
        console.log(`❌ Error at line ${lineNum}: Closing </${tagName}> without matching opening tag`);
        errorFound = true;
      } else if (lastOpenTag.name !== tagName) {
        console.log(`❌ Error at line ${lineNum}: Closing </${tagName}> but expected </${lastOpenTag.name}>`);
        console.log(`   Opening <${lastOpenTag.name}> was at line ${lastOpenTag.line}`);
        errorFound = true;
      } else {
        console.log(`Line ${lineNum}: Closing </${tagName}>`);
      }
    });
  });
  
  // Check for remaining open tags
  if (tagStack.length > 0) {
    console.log('\n❌ Unclosed tags found:');
    tagStack.forEach(tag => {
      console.log(`   <${tag.name}> opened at line ${tag.line} but never closed`);
    });
    errorFound = true;
  }
  
  if (!errorFound) {
    console.log('\n✅ All JSX tags are properly matched!');
  }
  
  return errorFound;
}

// Run the check
console.log('Checking JSX structure of App.js...\n');
checkJSXStructure(appJsContent);
