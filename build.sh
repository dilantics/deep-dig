#!/bin/sh
# Joins src/ into one index.html, which is the whole game.
cd "$(dirname "$0")" && python3 -I -c "
p=open('src/page.html').read()
js=''.join('<script>\n'+open('src/'+f+'.js').read()+'</script>\n' for f in ['layers','gear','bugs','jobs','forks','meta','art','audio','core'])
open('index.html','w').write(p.replace('/*SCRIPTS*/',js))"
