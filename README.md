# União Society Clube — mascote 3D V2

Visualizador Three.js do mascote V2, com animação de chute e comemoração.

## Executar

```powershell
git clone https://github.com/leandrogomesmachado/mascote-uniao-3d.git
cd mascote-uniao-3d
npm install
npm run dev
```

Abra o endereço informado pelo Vite.

## Modelo 3D

O arquivo binário V2 ainda precisa ser adicionado a `public/models/mascote_uniao_chute.glb`. O visualizador também permite selecionar o GLB localmente, sem enviá-lo a um servidor. Após adicionar o arquivo ao repositório, ele será carregado automaticamente.

## Produção

`npm run build` gera `dist/`. O projeto usa caminhos relativos para permitir publicação em subdiretórios.

## Estado

Protótipo V2: rosto em relevo com textura, perfil reconstruído e animação hierárquica de 4,7 s. Sem skinning ou expressões faciais independentes. Homologação visual em Three.js pendente. O código de geração e a referência original ainda não estão no repositório.
