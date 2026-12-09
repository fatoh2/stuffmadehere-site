import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ command }) => {
  // the C3 machines are the site's look in every build, production included (?variant=A shows the flat ones); the dev server
  // starts on today's look unless ?variant=C3
  const proto = command === 'serve' ? 'A' : 'C3';
  // PROTOTYPE: before first paint, hide the home page's plain title when the C3 hero will mill it (main.ts drops the class once the 3D is up)
  // and start the workshop light the hero waits for (hoop-looks.ts HDRI('workshop')) now, not after the scripts: on slow 4G it was the hero's last wait
  const hdr = `q.has('polyhaven')?'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/workshop_1k.hdr':'/proto/workshop-512.hdr'`;
  // and keep the servo axis's 56 px gutter (servo-look.ts, same conditions as servo.ts) from the start: added after the hero, it pushed the whole page left
  const m = `(s)=>matchMedia(s).matches`;
  const heroWait = `<script>(()=>{const q=new URLSearchParams(location.search),v=q.get('variant')??'${proto}',o=q.get('only'),m=${m},h=document.documentElement;if(v==='C3'&&(!o||o.split(',').includes('hero'))){h.classList.add('proto-hero-wait');const l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';l.href=${hdr};document.head.append(l)}if(v==='C3'&&(!o||o.split(',').includes('servo'))&&m('(hover: hover) and (pointer: fine)')&&!m('(prefers-reduced-motion: reduce)'))h.classList.add('proto-servo-gutter')})()</script>`;
  return {
    define: { __PROTO__: JSON.stringify(proto) },
    plugins: proto ? [{ name: 'proto-hero-wait', transformIndexHtml: (html: string, ctx: { filename: string }) => (ctx.filename.endsWith('index.html') ? html.replace('</head>', `${heroWait}</head>`) : html) }] : [],
    server: { port: 5173, strictPort: false, host: '127.0.0.1' },
    build: {
      target: 'es2022',
      sourcemap: false,
      rollupOptions: {
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          about: fileURLToPath(new URL('./about.html', import.meta.url)),
          ideas: fileURLToPath(new URL('./ideas.html', import.meta.url)),
          missing: fileURLToPath(new URL('./404.html', import.meta.url)),
          log: fileURLToPath(new URL('./log.html', import.meta.url)),
          embedHoop: fileURLToPath(new URL('./embed/hoop.html', import.meta.url)),
        },
      },
    },
  };
});
