# Resgate — Construindo o seu Primeiro Jogo de Naves

Desafio de projeto do bootcamp **Órbi Web Games Developer (DIO)**: jogo de naves 2D (*Resgate*) construído com **HTML5 Canvas**, **CSS3**, **JavaScript puro** e áudio procedural via **Web Audio API**, funcionando 100% offline (sem assets externos).

## Recursos

- **Visual arcade em camadas:** céu noturno com lua brilhante, estrelas cintilantes, montanhas e *skyline* urbano em parallax, além de estrada tática em movimento.
- **Entidades vetoriais animadas:** aeronave do jogador com hélice giratória, propulsor e inclinação dinâmica; drones inimigos; blindados terrestres; e sobreviventes acenando na estrada.
- **Efeitos visuais e *game feel*:** disparos com brilho neon, explosões em partículas (fogo e fumaça), *screen shake*, popups flutuantes (`+100`, `+50`, `SALVO! +150`), invulnerabilidade temporária após dano e dificuldade progressiva.
- **Áudio procedural offline:** efeitos de disparo, explosão, resgate, dano, início e *game over* sintetizados em tempo real via Web Audio API (com botão/atalho de mudo).
- **HUD e persistência:** pontuação, salvos, perdidos, barra de energia (3 níveis) e recorde salvo em `localStorage`.
- **Responsivo:** suporte a teclado e controles *touch* em telas menores.

## Controles

| Tecla | Ação |
|---|---|
| `W` / `S` ou `↑` / `↓` | Mover aeronave |
| `D`, `F` ou `Espaço` | Disparar |
| `P` ou `Esc` | Pausar / retomar |
| `M` | Ligar / desligar som |
| `Enter` | Iniciar / jogar novamente |

## Como jogar

Abra o arquivo `index.html` diretamente no navegador. Não há dependências externas nem etapa de build.
