const fs = require('fs');
const path = require('path');

// Read the App.js file
const appJsPath = path.join(__dirname, 'App.js');
const appJsContent = fs.readFileSync(appJsPath, 'utf8');

// Count opening and closing tags for common JSX elements
const tagCounts = {
  View: { open: 0, close: 0 },
  AnimatedView: { open: 0, close: 0 },
  SafeAreaView: { open: 0, close: 0 },
  ScrollView: { open: 0, close: 0 },
  TouchableOpacity: { open: 0, close: 0 },
  Text: { open: 0, close: 0 },
  TextInput: { open: 0, close: 0 },
  KeyboardAvoidingView: { open: 0, close: 0 }
};

// Count opening tags
Object.keys(tagCounts).forEach(tag => {
  const regex = new RegExp(`<${tag}`, 'g');
  const matches = appJsContent.match(regex);
  tagCounts[tag].open = matches ? matches.length : 0;
});

// Count closing tags
Object.keys(tagCounts).forEach(tag => {
  const regex = new RegExp(`</${tag}>`, 'g');
  const matches = appJsContent.match(regex);
  tagCounts[tag].close = matches ? matches.length : 0;
});

// Check for Animated.View specifically
const animatedViewOpenRegex = /<Animated\.View/g;
const animatedViewCloseRegex = /<\/Animated\.View>/g;
const animatedViewOpenMatches = appJsContent.match(animatedViewOpenRegex);
const animatedViewCloseMatches = appJsContent.match(animatedViewCloseRegex);

tagCounts['Animated.View'] = {
  open: animatedViewOpenMatches ? animatedViewOpenMatches.length : 0,
  close: animatedViewCloseMatches ? animatedViewCloseMatches.length : 0
};

// Print results
console.log('Tag counts:');
Object.keys(tagCounts).forEach(tag => {
  const { open, close } = tagCounts[tag];
  console.log(`${tag}: ${open} open, ${close} close`);
  if (open !== close) {
    console.log(`  MISMATCH: ${open - close} more ${open > close ? 'open' : 'close'} tags`);
  }
});

// Find line numbers for Animated.View tags to help locate the issue
console.log('\nLine numbers for Animated.View tags:');
const lines = appJsContent.split('\n');
lines.forEach((line, index) => {
  if (line.includes('<Animated.View')) {
    console.log(`  Line ${index + 1}: ${line.trim()}`);
  }
  if (line.includes('</Animated.View>')) {
    console.log(`  Line ${index + 1}: ${line.trim()}`);
  }
});