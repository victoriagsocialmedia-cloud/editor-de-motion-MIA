# Editor de motion

Editor local para criar vídeos verticais de motion design (Reels, TikTok, anúncios) a partir de um roteiro, com estilos inspirados em 18 referências, legendas animadas, fontes, narração e efeitos sonoros. Feito com [Remotion](https://www.remotion.dev).

## Duas versões

| Versão | Onde | O que faz |
|---|---|---|
| **Completa** | No computador (`Abrir editor.bat` ou `node editor/server.mjs`) | Tudo: prévia, render em 1080×1920, áudio, voz pelo ElevenLabs, efeitos, envio de arquivos, inspiração |
| **Web** | Vercel (`web-dist/`) | Só montar e conferir a prévia; baixar o projeto e o `.srt` para terminar no computador |

## Requisitos da versão completa
- Node.js 20 ou mais novo e `npm install`
- ffmpeg no PATH
- Python com numpy (efeitos sonoros e análise de inspiração), em `../ferramentas/venv`
- Para voz: uma chave do ElevenLabs, cadastrada pela aba **Gerar voz** (fica em `editor/config.local.json`, fora do git)

## Comandos
```bash
npm install
node editor/server.mjs          # editor completo em http://localhost:3210
node editor/web/build.mjs       # gera a versão web em web-dist/
npx remotion studio             # composições avulsas (V01, V09, Inss, Estilos...)
```

## Estrutura
- `src/editor/` — vídeo do editor (modelos de cena, legendas, fontes, referências, efeitos)
- `editor/app/` — interface; `editor/server.mjs` — servidor local; `editor/voz.mjs` — ElevenLabs e sincronia
- `editor/ferramentas/` — scripts Python (efeitos sonoros e análise de vídeo)
- `src/V01.tsx`, `src/V09.tsx`, `src/Inss.tsx`, `src/estilos/` — vídeos feitos durante o estudo
- `public/` — imagens, narrações e miniaturas das referências

## Direitos
As miniaturas em `public/referencias` são quadros de vídeos de outros autores, usados só como referência de estudo. As narrações foram geradas no plano gratuito do ElevenLabs. Confira as licenças antes de qualquer uso comercial.
