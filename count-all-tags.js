const fs = require('fs');
const path = require('path');

// Read the App.js file
const appJsPath = path.join(__dirname, 'App.js');
const appJsContent = fs.readFileSync(appJsPath, 'utf8');

// Function to count all JSX tags
function countAllTags(content) {
  // Remove comments
  const cleanedContent = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  
  // Count all open tags (excluding self-closing)
  const openTags = cleanedContent.match(/<([A-Z]\w*(?:\.\w+)*)(?:\s+[^>]*)?(?<!\/)>/g) || [];
  
  // Count all close tags
  const closeTags = cleanedContent.match(/<\/([A-Z]\w*(?:\.\w+)*)>/g) || [];
  
  // Create tag counts
  const openTagCounts = {};
  const closeTagCounts = {};
  
  // Count open tags
  openTags.forEach(tag => {
    const tagName = tag.match(/<([A-Z]\w*(?:\.\w+)*)/)[1];
    openTagCounts[tagName] = (openTagCounts[tagName] || 0) + 1;
  });
  
  // Count close tags
  closeTags.forEach(tag => {
    const tagName = tag.match(/<\/([A-Z]\w*(?:\.\w+)*)>/)[1];
    closeTagCounts[tagName] = (closeTagCounts[tagName] || 0) + 1;
  });
  
  // Print results
  console.log('JSX Tag Count Summary:');
  console.log('=====================');
  
  // Get all unique tag names
  const allTagNames = [...new Set([...Object.keys(openTagCounts), ...Object.keys(closeTagCounts)])];
  
  allTagNames.forEach(tagName => {
    const openCount = openTagCounts[tagName] || 0;
    const closeCount = closeTagCounts[tagName] || 0;
    const difference = openCount - closeCount;
    
    console.log(`${tagName}: ${openCount} open, ${closeCount} close`);
    if (difference !== 0) {
      console.log(`  ❌ MISMATCH: ${Math.abs(difference)} ${difference > 0 ? 'more open' : 'more close'} tags`);
    }
  });
  
  return { openTagCounts, closeTagCounts };
}

// Run the function
countAllTags(appJsContent);
