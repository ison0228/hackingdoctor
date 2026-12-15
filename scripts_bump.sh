#!/bin/sh
# 배포 전 캐시 무효화: /test/*.js|css 뒤에 ?v=<timestamp> 를 붙인다. 커밋 전에 실행.
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(/test/(flow\.css|estimate\.js|flow\.js|social\.js|law\.js))(\?v=[0-9]+)?#\1?v=$V#g" index.html
sed -i -E "s#var BUILD='[0-9]+'#var BUILD='$V'#" index.html
printf '{"build":"%s"}\n' "$V" > build.json
echo "v=$V"
