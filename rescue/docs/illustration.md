# 10초 수습왕 캐릭터

게임 전용 말풍선 마스코트와 가상의 팀장님, 엄마, 지우를 내장 ImageGen으로 한 번에 생성했다. 배경은 투명하며 네 캐릭터는 좌상단부터 시계 방향으로 말풍선, 팀장님, 지우, 엄마 순서다.

웹용 최종 파일은 [cast.webp](../public/assets/cast.webp)다. 게임 화면과 결과 카드는 이 한 파일에서 각 칸을 골라 쓴다. [공유 미리보기](../public/assets/challenge.png)는 게임의 캐릭터와 서체를 배치해 브라우저에서 캡처했다.

## 생성에 사용한 프롬프트

```text
Use case: illustration-story. Asset type: ORIGINAL character stickers, exactly FOUR fully separated cutouts, arranged on a precise 2 by 2 uniform invisible grid, on a SQUARE fully TRANSPARENT canvas. For a delightful Korean mobile word game about a wrong message sent to a group chat. High-quality Korean webtoon sticker design, exceptionally expressive faces, bold slightly organic very dark navy outlines, flat saturated fills, a single dynamic cel shadow shape per surface, simple shapes, round and lovable. A cohesive set, white and cobalt blue with punchy chartreuse, coral and lavender accents. Absolutely no text, no letters, no speech balloons with writing, no numbers, no logos, no panels, no backdrops, no paper sticker borders. Leave generous breathing room within each quadrant so no element crosses a quadrant boundary. Each occupies about 86% of a quadrant, centered exactly at its quadrant center.
UPPER LEFT (center at x25%,y25%): the large star mascot. A soft squishy WHITE talking-bubble character with an expressive white cloud-round almost circular body forming its face, a small pointed speech tail at bottom left, giant panicked eyes with pin pupils, a huge exaggerated dark navy open shocked mouth with coral tongue gasping, blush, springy white mitten hands, tiny cobalt sneakers. It is jumping in absolute comical panic at a bright cobalt blue smartphone in its right hand. Dynamic tilt and two big blue sweat drops flying, lime green jagged shock accents. Funny frantic readable cartoon silhouette. An adorable 'oh no, I pushed send!' feeling.
UPPER RIGHT (center at x75%,y25%): a compact head and shoulders avatar of a fictional middle-aged Korean office supervisor in navy jacket with pale shirt and lime tie, shiny black side-parted hair, square glasses, one arched eyebrow, deadpan confused expression. Face turned slightly to the right.
LOWER LEFT (x25%,y75%): a compact head and shoulders avatar of an original Korean mom in her 50s with short curly deep brown hair, small gold earrings and a coral sweater, hands on hips, giving an affectionate skeptical side-eye.
LOWER RIGHT (x75%,y75%): a compact head and shoulders avatar of an original androgynous young Korean adult age 26 wearing a lavender hoodie, tousled dark brown bangs and a wry amused grin, holding up a smartphone curiously.
Keep the four completely independent, crop-safe, similar sizes. Maximize the charm, professional line quality and personality. No surrounding objects. Clear completely alpha-transparent space between all four assets, every character and all its motion accents MUST lie entirely within its own quadrant.
```
