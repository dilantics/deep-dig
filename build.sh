#!/bin/sh
cd "$(dirname "$0")" && python3 -I -c "
p=open('src/page.html').read();c=open('src/core.js').read();open('index.html','w').write(p.replace('/*CORE*/',c))"
