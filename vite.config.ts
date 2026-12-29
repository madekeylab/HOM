import { defineConfig } from 'vite';
// 상대 경로: 어느 하위 폴더에 올려도 동작한다
export default defineConfig({ base: './', server: { port: 5510 }, build: { target: 'es2022' } });
