// .tflite 모델 파일을 앱에 같이 묶기 위한 설정 (react-native-fast-tflite)
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('tflite');

module.exports = config;
