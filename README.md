# União Society Clube — Mascote 3D V3

Rebrand experimental baseado na segunda referência conceitual aprovada: personagem com brasão integrado ao rosto, uniforme verde/azul/dourado, camisa personalizada e celebração de joelhos em um campo society ao entardecer.

## Executar

    git clone https://github.com/leandrogomesmachado/mascote-uniao-3d.git
    cd mascote-uniao-3d
    npm install
    npm run dev

Abra o endereço indicado pelo Vite. Se já tiver clonado, execute git pull --ff-only antes de npm install.

Não há dependência de arquivo GLB externo. A geometria e as texturas são construídas em Three.js. O botão Exportar GLB gera um arquivo binário com o mascote, a bola, as quatro malhas com skinning, os materiais e uma animação amostrada a 30 FPS. A arena é renderizada pelo aplicativo e não faz parte do GLB exportado.

## Animação e arena

- Preparação, corrida, chute, trajetória da bola até o gol e comemoração deslizando de joelhos (8,4 s).
- Câmera cinematográfica, câmera livre, controle de tempo, velocidade e qualidade.
- Rosto em geometria volumétrica, olhos em camadas, sobrancelhas, sorriso, placas do brasão em relevo e superfícies suaves.
- Quatro malhas de membros com pesos suavizados em três ossos cada; uniforme e acessórios acompanham os ossos.
- Texturas procedurais, materiais metálicos e de tecido, bola com painéis pentagonais e hexagonais.
- Gramado, linhas, traves e redes, alambrado, arquibancadas, refletores, placas do clube e céu procedural ao entardecer.

## Verificação

    npm test
    npm run build

O teste de sintaxe e os testes da trajetória e da linha do tempo são independentes da renderização. A aprovação artística, os testes WebGL reais, o desempenho em celulares e a importação do GLB no Blender ainda devem ser homologados. O personagem é uma reconstrução procedural, não uma escultura manual com retopologia artística. As pálpebras são representadas pela escala dos olhos; não há morph targets faciais nem simulação de tecido. O chute e a bola são coreografados, sem motor físico de colisão. A arena é conceitual, não uma reprodução arquitetônica de um campo existente.

Para publicar, npm run build gera dist/. A configuração Vite usa caminhos relativos.
