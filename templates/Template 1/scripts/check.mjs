import {readdirSync,readFileSync,statSync} from 'node:fs';
import {Script} from 'node:vm';
import {join} from 'node:path';
let count=0;for(const n of readdirSync('dist')){if(n.endsWith('.js')){new Script(readFileSync(join('dist',n),'utf8'),{filename:n});count++}if(n.endsWith('.html')){for(const m of readFileSync(join('dist',n),'utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].trim()){new Script(m[1],{filename:n});count++}}}}
console.log(`Parsed ${count} JavaScript files / inline blocks successfully.`);
