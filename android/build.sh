#!/bin/bash
# 重新打包：python3 assets.py && ./build.sh
set -e; cd "$(dirname "$0")"; export KS_PASS; unset JAVA_TOOL_OPTIONS
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar; rm -rf out; mkdir -p out/cls
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -d out/cls src/tw/yingchi/pond/Main.java 2>&1 | grep -v -i 'warning\|^Note' || true
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/cls
aapt package -f -M AndroidManifest.xml -S res -A assets -I $JAR -F out/raw.apk
(cd out && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 out/raw.apk out/aligned.apk
# 簽章不放在儲存庫裡。沿用舊簽章才能直接覆蓋安裝；沒有的話會產生一把新的
: "${KS_PASS:?請先設定簽章密碼，例如 export KS_PASS=你的密碼}"; KEY=${KEY:-sign.jks}
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass "$KS_PASS" -keypass "$KS_PASS" -alias pond -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Games"
apksigner sign --ks "$KEY" --ks-pass env:KS_PASS --min-sdk-version 26 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out ../dist/yingchi-1.0.apk out/aligned.apk
apksigner verify --verbose --min-sdk-version 26 ../dist/yingchi-1.0.apk | head -6; zipalign -c -p 4 ../dist/yingchi-1.0.apk && echo aligned; ls -la ../dist/yingchi-1.0.apk
