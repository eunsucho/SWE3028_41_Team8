# 0001. 앱은 React Native + Expo

- 날짜: 2026-10-30 · 상태: 채택

## 배경
스마트폰 현미경 사진을 찍는 앱이라 카메라 접근이 핵심이다. 웹은 카메라 제어(초점·노출)와 설치형 경험이 약해 제외했다. 후보는 Flutter와 React Native.

## 결정
React Native + Expo(SDK 58, Expo Router)로 만든다.

## 이유
- 담당자 1명이 짧은 기간(W9–W12)에 iOS·Android를 같이 내야 한다. Expo Go로 빌드 없이 휴대폰에서 바로 확인할 수 있다.
- Supabase 공식 JS 클라이언트가 그대로 동작한다.
- 카메라를 더 세게 다뤄야 하면 dev build로 VisionCamera를 붙일 길이 있다(0004).

## 결과
- 이 PC엔 Android SDK가 없어 네이티브 빌드는 EAS 클라우드 빌드로 한다.
- Node 25에서 엔진 경고가 난다. Node 24 LTS를 권장.
