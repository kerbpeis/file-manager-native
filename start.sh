#!/bin/bash
echo "Starting Expo development server..."
cd /Users/wangzhichao/gemini/file-manager-native
npx expo start --web --port 19006 &
echo "Server should be available at http://localhost:19006"
echo "Press Ctrl+C to stop the server"
wait