// The alert logic and names are the website's own modules, so both always agree on what counts as an incident.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');
const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../src')];
module.exports = config;
