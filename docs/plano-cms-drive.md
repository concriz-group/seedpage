# CMS composto no Google Drive — Plano detalhado

## 1. Princípios

1. **Drive é a única fonte de verdade.** Sem banco. Cada arquivo tem um `fileId` estável; a referência entre arquivos é sempre o link do Drive.
2. **Pasta = URL.** `/pages/produtos/racao-premium` vira `/produtos/racao-premium/`.
3. **Tabela = bloco.** O editor só monta tabelas em Docs. A primeira célula nomeia o bloco e as variantes.
4. **Poucas camadas.** Site → Template → Layout → Região → Bloco, mais Fragmentos para reuso. Nada além disso.
5. **O catálogo de blocos vive no processor.** Editores compõem e parametrizam; bloco novo é trabalho de dev.
6. **Saída é HTML estático.** Publicado em CDN, com `sitemap.xml` e `robots.txt` para crawlers externos indexarem.

---

## 2. Estrutura de pastas no Drive

```
/meu-site/
  site.config            (Sheet)  identidade, tema, nav, footer
  /layouts/              (Sheet, 1 por layout)
  /templates/            (Doc, 1 por tipo de página)
  /fragments/            (Doc, trechos reutilizáveis)
  /components/
    catalog              (Sheet)  documentação dos blocos disponíveis
  /assets/               imagens, PDFs, fontes
  /pages/                (Docs; a árvore de pastas define as URLs)
    index                → /
    /produtos/
      index              → /produtos/
      racao-premium      → /produtos/racao-premium/
```

Convenções:
- Nome do arquivo em minúsculas, sem acentos, hífen como separador. O processor gera o slug a partir do nome.
- `index` dentro de uma pasta é a página da própria pasta.
- Arquivo com prefixo `_` (ex.: `_rascunho`) é ignorado na publicação.

---

## 3. Formato de cada arquivo

### 3.1 `site.config` (Sheet, abas nomeadas)

**Aba `site`** — chave/valor:

| chave         | valor                          |
|---------------|--------------------------------|
| name          | Agrocatanho                    |
| domain        | https://www.exemplo.com.br     |
| language      | pt-BR                          |
| default_template | page                        |
| nav           | (link do Doc em /fragments/nav)|
| footer        | (link do Doc em /fragments/footer) |
| favicon       | (link em /assets/)             |

**Aba `theme`** — vira CSS custom properties:

| token            | valor     |
|------------------|-----------|
| color-primary    | #1F6F3A   |
| color-bg         | #FFFFFF   |
| font-body        | Inter     |
| font-heading     | Poppins   |
| radius           | 8px       |
| max-width        | 1200px    |

**Aba `redirects`** — `de | para` (opcional).

### 3.2 Layout (Sheet, 1 por layout, em `/layouts/`)

Define apenas geometria. Exemplo `two-column`:

| region   | order | width  | tag     | required |
|----------|-------|--------|---------|----------|
| header   | 1     | full   | header  | yes      |
| hero     | 2     | full   | section | no       |
| main     | 3     | 8/12   | main    | yes      |
| sidebar  | 4     | 4/12   | aside   | no       |
| footer   | 5     | full   | footer  | yes      |

Layouts iniciais: `single-column`, `two-column`, `landing` (sem sidebar, hero obrigatório).

### 3.3 Template (Doc, 1 por tipo de página, em `/templates/`)

Um Doc com uma tabela `template-metadata` no topo e, opcionalmente, blocos padrão por região.

Tabela `template-metadata`:

| layout        | (link do Sheet em /layouts/two-column) |
| header        | (link do fragmento header)             |
| footer        | (link do fragmento footer)             |
| sidebar       | (link do fragmento sidebar-padrao)     |
| required      | hero, main                             |

Abaixo dessa tabela, o editor pode colocar blocos "pré-montados" que toda página desse template herda (ex.: um CTA no fim do `main`). Uma página pode sobrescrever uma região inteira.

Templates iniciais: `page`, `article`, `landing`, `product`.

### 3.4 Página (Doc em `/pages/`)

Estrutura de um Doc de página, de cima para baixo:

1. Conteúdo livre e blocos, separados em regiões por **linha horizontal** (`---` no Docs). A ordem das regiões segue o layout; a primeira fatia é `hero` (se o layout tiver), a próxima é `main`, etc. Alternativa mais explícita: cada fatia começa com uma tabela `section-metadata` contendo `region | main`.
2. Tabela `metadata` no fim do Doc.

Tabela `metadata`:

| title        | Ração Premium 15kg                  |
| description  | Ração para cães adultos…            |
| template     | product                             |
| image        | (link em /assets/)                  |
| tags         | racao, caes                         |
| published    | 2026-09-14                          |
| noindex      | false                               |

Tabela `section-metadata` (opcional, uma por região):

| region      | main            |
| style       | dark, narrow    |
| background  | (link de imagem)|

Texto solto (parágrafos, títulos, listas, imagens) fora de tabelas vira o bloco implícito `text`. Isso é o que torna o Doc legível como documento normal.

### 3.5 Bloco (tabela dentro de um Doc)

Primeira célula: `nome (variante1, variante2)`. Linhas seguintes: conteúdo. Cada bloco tem um contrato de colunas documentado no catálogo.

Exemplo `cards (3-colunas)`:

| cards (3-colunas) |                        |                      |
|-------------------|------------------------|----------------------|
| (imagem)          | **Título 1** texto…    | [Saiba mais](link)   |
| (imagem)          | **Título 2** texto…    | [Saiba mais](link)   |

Exemplo `fragment`:

| fragment |
|----------|
| (link do Doc em /fragments/cta-whatsapp) |

### 3.6 Fragmento (Doc em `/fragments/`)

Um Doc comum, sem `metadata`. Pode conter texto e blocos. Ao ser referenciado, seu conteúdo é injetado no lugar da tabela `fragment`. Fragmentos podem referenciar outros fragmentos (limite de profundidade: 3, para evitar ciclos).

### 3.7 Catálogo (`/components/catalog`, Sheet)

Documentação para o editor. Uma linha por bloco:

| block   | variants                | columns                       | description             |
|---------|-------------------------|-------------------------------|-------------------------|
| hero    | dark, full, centered    | imagem, título+texto, botão   | destaque no topo        |
| cards   | 2-colunas, 3-colunas    | imagem, texto, link           | grade de cartões        |
| …       |                         |                               |                         |

---

## 4. Catálogo de blocos v1

| bloco       | função                                   |
|-------------|------------------------------------------|
| text        | implícito; texto livre entre tabelas     |
| hero        | destaque: imagem, título, CTA            |
| cards       | grade de cartões                         |
| columns     | N colunas de conteúdo livre              |
| image       | imagem com legenda, alinhamento          |
| gallery     | grade de imagens                         |
| cta         | faixa com título e botão                 |
| accordion   | perguntas e respostas                    |
| table       | tabela de dados (variante `striped`)     |
| video       | embed YouTube/Vimeo                      |
| embed       | iframe controlado (mapa, formulário)     |
| fragment    | inclui outro Doc                         |
| list-pages  | lista automática de páginas de uma pasta (ex.: blog) |
| metadata / section-metadata | não renderizam; configuram |

Regra de ouro: variante nova é grátis (só CSS); bloco novo custa dev. Comece com 10–14 e resista a crescer.

---

## 5. Regras de resolução

1. **Herança**: `site.config` → template → página. A página vence. Uma região definida na página substitui a mesma região do template por inteiro (não faz merge).
2. **Referências**: qualquer link `docs.google.com/document/d/<id>` ou `drive.google.com/file/d/<id>` é resolvido para o `fileId`. Links para páginas em `/pages/` viram URLs internas; links para `/fragments/` viram inclusão; links para `/assets/` viram URLs de mídia otimizada.
3. **Variantes**: tudo entre parênteses no nome do bloco vira classe CSS (`.hero.dark.full`).
4. **Slug**: nome do arquivo normalizado; a metadata pode sobrescrever com `slug`.
5. **Imagens**: baixadas do Drive, redimensionadas (ex.: 400/800/1600px) e servidas com `srcset`.
6. **Erros**: bloco desconhecido, coluna faltando ou fragmento inexistente geram aviso no relatório de build, nunca quebram a página (renderiza como `text`).

---

## 6. Árvore intermediária (JSON)

Todo Doc é convertido para esta estrutura antes de virar HTML. Isso desacopla o Drive do renderizador.

```json
{
  "path": "/produtos/racao-premium/",
  "sourceId": "1AbC…",
  "hash": "sha256…",
  "metadata": {
    "title": "Ração Premium 15kg",
    "description": "…",
    "template": "product",
    "tags": ["racao", "caes"],
    "published": "2026-09-14",
    "noindex": false
  },
  "layout": "two-column",
  "regions": [
    {
      "name": "hero",
      "style": ["dark"],
      "blocks": [
        {
          "type": "hero",
          "variants": ["dark", "full"],
          "rows": [
            [ {"kind": "image", "src": "assets/…", "alt": "…"},
              {"kind": "richtext", "html": "<h1>…</h1><p>…</p>"},
              {"kind": "link", "href": "/contato/", "text": "Fale conosco"} ]
          ]
        }
      ]
    },
    {
      "name": "main",
      "blocks": [
        {"type": "text", "html": "<p>…</p>"},
        {"type": "fragment", "ref": "1XyZ…", "resolved": { "blocks": ["…"] }}
      ]
    }
  ]
}
```

Tipos de célula: `richtext`, `image`, `link`, `text`, `empty`. Quem escreve um renderizador novo (React, outro tema) só precisa entender este JSON.

---

## 7. Pipeline do processor

```
[1] Descoberta   Drive API: lista recursivamente /pages, /templates, /fragments, /layouts
                 → mapa fileId → path, modifiedTime, md5

[2] Diff         compara com cache anterior (arquivo JSON no próprio Drive ou no repositório de saída)
                 → só reprocessa o que mudou + dependentes (página que usa fragmento alterado)

[3] Leitura      Docs API (documents.get) → JSON do Google Docs
                 Sheets API para config/layouts

[4] Parse        Docs JSON → árvore intermediária (seção 6)
                 - detecta tabelas, nomeia blocos, extrai variantes
                 - divide regiões por linha horizontal / section-metadata
                 - converte parágrafos em richtext (h1–h6, p, ul, ol, strong, em, a, img)

[5] Resolução    aplica herança template → página, injeta fragmentos, resolve links e imagens

[6] Render       árvore → HTML por template (um renderizador por bloco) + CSS gerado do theme
                 - HTML semântico, sem JS obrigatório
                 - JS opcional só para accordion/gallery, carregado sob demanda

[7] Saída        /dist com index.html por página, /assets otimizados,
                 sitemap.xml, robots.txt, feed.xml (para /blog), relatório de build

[8] Publicação   push para GitHub Pages / Cloudflare Pages / S3+CloudFront
```

Disparo: cron a cada N minutos (Cloud Run job, GitHub Actions) ou Drive push notification (webhook) para publicar em segundos. Preview: uma pasta `/pages` de rascunho pode gerar um site em subdomínio `preview.`.

Stack sugerida: Node ou Python; sem framework pesado. Renderizador com templates simples (Nunjucks/Jinja) para facilitar temas.

---

## 8. Fases de implementação

**Fase 0 — Especificação (1 semana)**
- Fixar o contrato de blocos v1 e os 3 layouts.
- Criar o site de exemplo no Drive com 5 páginas, 2 templates, 3 fragmentos.

**Fase 1 — MVP (2–3 semanas)**
- Descoberta + leitura + parse → JSON.
- Blocos: text, hero, cards, columns, image, cta, fragment.
- Render de 1 layout, publicação em GitHub Pages, sitemap.

**Fase 2 — Produto usável (2–3 semanas)**
- Templates e herança, section-metadata, todos os layouts.
- Cache/diff incremental, otimização de imagens, relatório de build legível.
- Catálogo de componentes preenchido e guia do editor (em Doc, no próprio Drive).

**Fase 3 — Escala (contínuo)**
- Webhook do Drive para publicação quase em tempo real.
- Preview por pasta, redirects, `list-pages`, feed RSS.
- Multi-site: uma pasta raiz por site, mesmo processor, temas diferentes.
- Templates e fragmentos compartilhados entre sites via Drive compartilhado.

---

## 9. Decisões e riscos

| decisão | recomendação |
|---------|--------------|
| Regiões por `---` ou por `section-metadata`? | Suportar os dois; `---` para o caso simples, tabela quando precisar de estilo. |
| Onde guardar o cache de build? | No repositório de saída (arquivo `build-state.json`). Mantém "sem banco". |
| Busca no site | Sem banco, usar buscador externo (Google Programmable Search) ou índice JSON estático gerado no build para busca no cliente. |
| Limites da Drive/Docs API | Quotas por minuto; o diff incremental resolve na prática. Cache local dos JSONs de Docs. |
| Editores quebrando o contrato | O relatório de build mostra erro por página e por bloco, com link direto para o Doc. |
| Ciclos em fragmentos | Profundidade máxima 3 e detecção de ciclo no build. |
| Versionamento | O histórico de versões do Docs cobre o conteúdo; a saída HTML fica versionada no Git. |
