# Galeria de Projetos — CROMOFORTE

Este diretório armazena as fotos locais exibidas na seção **Galeria de Projetos** do site institucional da CROMOFORTE.

## Especificações Recomendadas de Imagem
- **Formatos aceitos:** `.webp` (preferencial) ou `.jpg`
- **Proporção:** `4:3` ou `16:10`
- **Resolução ideal:** `1200x900px` (ou `1200x750px`)
- **Tamanho máximo recomendado:** até `300 KB` por arquivo para carregamento rápido

## Como Substituir as Fotos da Galeria

1. Salve as imagens reais nesta pasta com nomes padronizados:
   - `projeto-01.jpg` (ou `.webp`)
   - `projeto-02.jpg`
   - `projeto-03.jpg`
   - `projeto-04.jpg`
   - `projeto-05.jpg`
   - `projeto-06.jpg`

2. Abra o arquivo `src/config.ts` e localize a constante `GALERIA_CROMOFORTE`.

3. Em cada item do array, substitua a URL da chave `imagem` pelo caminho relativo do arquivo local:

```ts
// Antes:
imagem: 'https://images.unsplash.com/photo-1537462715879-360eeb61a0ad?auto=format&fit=crop&w=1200&q=80',

// Depois:
imagem: 'assets/img/galeria/projeto-01.jpg',
```

4. Execute `npm run build` e reinicie o servidor. O Lightbox e os cartões da galeria atualizarão automaticamente.
