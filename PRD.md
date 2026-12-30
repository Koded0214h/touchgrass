# Touch Grass
### Product Requirements Document (PRD)

**Product name:** Touch Grass  
**Tagline:** Your AI needs a break. So do you.  
**Product category:** Interactive digital experience / Developer lifestyle  
**Document status:** Initial product specification  
**Version:** 1.0

---

# 1. Product Overview

## 1.1 What is Touch Grass?

Touch Grass is an immersive, interactive website designed to encourage developers to take breaks from their screens, particularly when their AI coding assistants run out of tokens, hit usage limits, or become temporarily unavailable.

The idea is simple:

A developer is deep into a coding session. Claude gets rate-limited. Codex runs out of usage. Their AI assistant needs a break.

Instead of opening another tab, scrolling through social media, or staring at their terminal waiting for their allowance to reset, they visit Touch Grass.

They're welcomed by a beautiful, peaceful digital environment with one message:

**Your AI needs a break. So do you.**

They can choose an environment, explore its little details, listen to ambient sounds, start a break timer, and spend a few minutes away from the usual developer workflow.

Touch Grass is intentionally simple. It is not a productivity application, an AI monitoring dashboard, or another developer tool.

It is a tiny digital escape.

## 1.2 Product Vision

Create a little corner of the internet that makes taking a break feel enjoyable.

The website should be beautiful enough that people want to explore it, simple enough that they can use it immediately, and playful enough that they remember it and share it.

The experience should feel like stepping into another world, rather than using another application.

## 1.3 Core Message

**Your AI needs a break. So do you.**

Supporting messages and copy:

- Your tokens are on vacation. You should be too.
- No prompts. No tokens. Just vibes.
- Your agent has stopped working. Have you tried going outside?
- 404: Grass not found.
- Welcome back, human.
- The only context you need right now is your surroundings.

The tone should be playful, warm, slightly sarcastic, and familiar to developers without becoming excessively technical.

---

# 2. Problem Statement

AI coding assistants have become part of many developers' everyday workflows.

Developers regularly encounter usage limits, rate limits, exhausted quotas, and temporary unavailability while working.

The typical response is to wait, switch providers, or continue browsing.

However, these moments also present an opportunity to take a genuine break.

Touch Grass turns that frustrating moment into an enjoyable experience by providing a small, interactive environment that encourages users to disconnect temporarily.

The product does not attempt to solve AI usage limits. It makes the waiting experience more enjoyable.

---

# 3. Target Audience

### Primary audience

Software developers who regularly use AI-powered coding assistants.

Examples include users of:

- Claude and Claude Code.
- OpenAI Codex.
- GitHub Copilot.
- Cursor.
- Windsurf.
- Other AI coding assistants.

### Secondary audience

- Developers who spend long hours coding.
- Designers and technical creatives.
- People who enjoy interactive internet experiences.
- Anyone looking for a small digital escape.

The experience should not require technical knowledge to use.

---

# 4. Product Principles

The following principles should guide every product and design decision.

**1. Experience over functionality**

The website should feel like an experience, not a collection of features.

**2. Simplicity**

Users should understand what the website does within seconds. Avoid unnecessary navigation, settings, dashboards, and onboarding.

**3. Visual quality**

The environments should be the primary attraction. Every scene should feel intentionally designed.

**4. Alive environments**

The worlds should feel like living places rather than static illustrations.

**5. User choice**

Different people enjoy different visual aesthetics. Users should be able to choose their preferred environment and experience.

**6. Respect the break**

The interface should encourage users to step away from their devices rather than encourage endless interaction.

---

# 5. Core User Experience

The website should have a simple, intuitive flow.

## 5.1 First Visit

When a user opens Touch Grass, they are immediately presented with a beautiful landing experience.

The landing screen should contain:

- A visually immersive illustrated environment.
- The main headline: "Your AI needs a break. So do you."
- A short supporting description.
- A prominent call to action: "Let's touch grass."
- A subtle indication that the user can explore different worlds.

The landing page should not feel like a traditional SaaS website.

Avoid conventional hero sections, feature grids, pricing tables, testimonials, and large navigation bars.

The environment itself should function as the visual identity of the landing page.

## 5.2 Choosing an Environment

Users should be able to select the kind of world they want to enter.

The available environments will initially include:

### A. Anime Countryside

A peaceful, anime-inspired countryside environment.

Visual characteristics:
- Lush green grass.
- Dense forests.
- Rolling hills.
- Open skies.
- Soft sunlight.
- Beautiful environmental compositions.
- Small characters resting or interacting with the environment.

The visual direction should capture the feeling of peaceful, hand-painted animated countryside without reproducing existing copyrighted characters or artwork.

### B. Pixel World

A retro-inspired pixel art environment.

Visual characteristics:
- Pixelated landscapes.
- Small animated characters.
- Pixel-art forests and fields.
- Retro game-inspired environmental details.
- Animated birds, animals, plants, and water.
- Nostalgic colour palettes.

### C. Storybook World

A hand-illustrated environment with a whimsical, storybook aesthetic.

Visual characteristics:
- Organic illustrations.
- Expressive little characters.
- Textured backgrounds.
- Soft colours.
- Playful environmental discoveries.

### D. Dream World

A more atmospheric and surreal environment.

Visual characteristics:
- Soft 3D or stylised 3D landscapes.
- Floating environmental elements.
- Atmospheric lighting.
- Dreamlike skies.
- Gentle movement and transitions.
- More experimental visual compositions.

Users should also have an option to enter a random environment.

The selection screen should display visual previews of the environments instead of relying on text descriptions alone.

Remember the user's preferred environment locally so that returning users can enter their chosen world quickly.

## 5.3 Entering a World

Once a user selects an environment, the website transitions into the selected experience.

Each world should feel complete and immersive.

The environment must fill the available viewport and remain the focus of the experience.

The interface should be minimal and unobtrusive.

Available interface elements:

- Break duration selector.
- Start break button.
- Ambient sound controls.
- Pause/resume timer.
- Return to world selection.
- Optional random message.
- Exit or return action.

The interface must not overwhelm the environment.

---

# 6. Core Features and Functional Requirements

## 6.1 Interactive Environments

**Priority: P0 — Essential**

Each environment must have its own distinct art direction and visual implementation.

Requirements:

- Each environment must be responsive.
- Each environment must have its own background assets.
- Foreground, middle-ground, and background elements should be layered where appropriate.
- Environmental elements should animate independently.
- Users should be able to move between environments.
- The experience must remain visually coherent on desktop and mobile.
- Each environment should have unique details and interactions.

Environments should not simply be four versions of the same background.

## 6.2 Environmental Animations

**Priority: P0 — Essential**

Animation is one of the most important parts of Touch Grass.

The environments should feel alive.

Animations should include, where appropriate:

**Background animations**
- Slowly moving clouds.
- Gentle wind movement.
- Swaying tree branches.
- Moving grass and flowers.
- Changing sunlight.
- Subtle atmospheric effects.

**Living elements**
- Birds flying across the environment.
- Butterflies moving between flowers.
- Small animals moving naturally.
- Frogs hopping.
- Fish swimming.
- Other small environmental discoveries.

**Water and nature**
- Flowing streams.
- Small ripples in ponds.
- Falling leaves.
- Moving plants.
- Rain and other weather effects where appropriate.

Animations should happen naturally and continuously without demanding attention.

Motion should have different speeds and frequencies to avoid making the environment feel mechanically repetitive.

## 6.3 Environmental Interactions

**Priority: P1 — Important**

Users should be able to interact with selected elements in the environment.

Examples:

- Clicking a frog makes it jump.
- Hovering over a butterfly makes it fly away.
- Clicking a flower triggers a small animation.
- Clicking a pond creates ripples.
- Discovering an object reveals a short message.
- Clicking an animal triggers a unique reaction.

Not every environmental element needs to be interactive.

Interactions should reward curiosity without turning the website into a complicated game.

## 6.4 Break Timer

**Priority: P0 — Essential**

Users should be able to select how long they want to take a break.

Initial durations:

- 5 minutes.
- 10 minutes.
- 15 minutes.
- 30 minutes.

Requirements:

- Display the selected duration clearly.
- Provide start, pause, resume, and reset functionality.
- Display remaining time in a subtle interface.
- Allow users to continue exploring their environment while the timer runs.
- Provide a notification or visual indication when the timer ends.
- Do not interrupt the experience unnecessarily.

The timer should use reliable elapsed-time calculations rather than depending only on frame-by-frame animation updates.

A user refreshing the page should not accidentally restart an active timer.

## 6.5 Random Developer Messages

**Priority: P1 — Important**

Introduce humorous messages that occasionally appear within the experience.

Examples:

- "Claude is thinking about its life choices."
- "Your tokens are on vacation. You should be too."
- "404: Grass not found. Please go outside."
- "Your agent has stopped working. Have you tried going outside?"
- "The only context you need right now is your surroundings."
- "No prompts. No tokens. Just vibes."
- "Your next completion can wait."

Messages should be displayed at appropriate intervals and should not become disruptive.

Some messages can be triggered by interactions with environmental objects.

The messaging should be configurable so that more messages can be added without changing the core implementation.

## 6.6 Ambient Audio

**Priority: P1 — Important**

The experience should support optional environmental audio.

Examples:

- Birds chirping.
- Wind blowing.
- Leaves rustling.
- Flowing water.
- Rain.
- Gentle environmental ambience.

Requirements:

- Audio must be optional.
- Audio must never autoplay before user interaction.
- Provide mute/unmute controls.
- Provide volume control where practical.
- Different environments should support different audio atmospheres.
- Audio should loop naturally without noticeable interruptions.

## 6.7 Return Experience

**Priority: P0 — Essential**

When the break timer ends, display a small message.

Example:

"Welcome back, human."

"Your AI might be ready. But are you?"

Provide a simple action:

"Back to the trenches →"

Users should also be able to leave the environment manually.

The experience should never lock users into a break.

---

# 7. Design System and Visual Direction

## 7.1 Colour Palette

Green is the central colour family of Touch Grass.

The overall design should draw inspiration from nature.

Suggested palette:

- Deep forest green.
- Natural leaf green.
- Soft sage.
- Grass green.
- Pale mint.
- Warm off-white.
- Soft sunlight yellow.

Each environment can introduce its own supporting colours while maintaining the overall green-led identity.

Avoid excessive neon greens, cyberpunk styling, and glowing developer-dashboard aesthetics.

## 7.2 Typography

Typography should feel calm, friendly, and effortless to read.

The exact typeface can be selected during the design process.

Requirements:

- Excellent readability.
- Comfortable line heights.
- Clear hierarchy.
- Friendly visual character.
- Consistent typography across environments.

The interface should not compete visually with the illustrations.

## 7.3 Spacing and Layout

Spacing should be generous and easy on the eyes.

Requirements:

- Avoid crowded interfaces.
- Use consistent spacing tokens.
- Keep interface elements comfortably separated.
- Maintain appropriate margins on mobile.
- Avoid unnecessarily large control panels.
- Prioritise visual balance and breathing room.

## 7.4 Animation Principles

Animation should be a defining characteristic of the product.

Principles:

**Organic movement:** Environmental objects should move naturally rather than mechanically.

**Layered movement:** Different elements should move independently, creating a sense of depth.

**Subtle repetition:** Repeated animations should not become visually annoying.

**Responsive interaction:** Objects should react to users where appropriate.

**Smooth transitions:** Moving between experiences should feel intentional and seamless.

**Performance awareness:** Heavy animation must not result in poor responsiveness, excessive CPU/GPU usage, or rapid battery drain.

The website should support reduced-motion preferences and provide a way to pause nonessential animations.

---

# 8. Responsive Design

**Priority: P0 — Essential**

Touch Grass must work beautifully on:

- Desktop computers.
- Laptops.
- Tablets.
- Mobile phones.

Mobile is particularly important because the website should encourage people to leave their desks and potentially use their phones while taking a break.

Requirements:

- Environments should adapt to different aspect ratios.
- Important characters and focal points should remain visible.
- Interface controls should be touch-friendly.
- No horizontal overflow.
- The visual experience must not become cramped on small screens.
- Desktop-specific interactions such as hover effects must have mobile alternatives.

Support both portrait and landscape orientations where possible.

The environment should adapt its composition to the available screen rather than simply shrink the desktop design.

---

# 9. Technical Requirements

## 9.1 Proposed Technology Stack

The implementation should be frontend-first.

Suggested stack:

| Layer | Technology |
|---|---|
| Framework | Next.js |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI | React |
| Animation | Motion for React |
| Complex animations | Canvas or WebGL where justified |
| Audio | HTML Audio API / Web Audio API |
| Persistence | LocalStorage |
| Deployment | Ship It / VPS |

The specific animation technology should be selected based on the needs of each environment.

Do not force every animation into the same library.

For example:
- CSS animations for simple environmental movement.
- Motion for React for interface transitions and interactive elements.
- Canvas for particle effects and large numbers of moving objects.
- WebGL or Three.js for environments that genuinely benefit from 3D rendering.

Avoid introducing unnecessary rendering complexity.

## 9.2 Backend

The MVP should not require a backend.

There should be:

- No authentication.
- No user accounts.
- No database.
- No subscription system.
- No API integrations with AI providers.

Store simple preferences locally, including the selected environment, audio preference, and other lightweight settings.

The website should not attempt to automatically detect Claude, Codex, or other provider rate limits.

The core experience works entirely independently.

## 9.3 Performance

**Priority: P0 — Essential**

The website must remain lightweight and responsive despite its animation-heavy nature.

Requirements:

- Optimise image and illustration assets.
- Lazy-load environments when appropriate.
- Avoid unnecessary JavaScript execution.
- Avoid excessive simultaneous animated objects.
- Use efficient animation techniques.
- Avoid unnecessary React re-renders.
- Pause or reduce animation work when the page is hidden.
- Provide a graceful fallback for devices that cannot handle the full experience.

Target a smooth 60 FPS experience on reasonably capable modern devices where practical, without making it a requirement that excludes lower-end devices.

Performance should be measured on real mobile hardware as well as desktop.

---

# 10. Accessibility

The website should be enjoyable and usable by as many people as possible.

Requirements:

- Respect the operating system's reduced-motion preference.
- Provide controls for animation and audio.
- Maintain readable text contrast.
- Provide keyboard-accessible interface controls.
- Use appropriate semantic HTML.
- Provide accessible names for icon-only buttons.
- Never make essential information dependent solely on animation or sound.

---

# 11. Scope and Priorities

## MVP — Version 1

The first release should include:

1. A visually polished landing screen.
2. Environment selection.
3. Four distinct visual environments.
4. Responsive scene layouts.
5. Animated environmental elements.
6. Basic interactive environmental discoveries.
7. Break timer with the initial duration options.
8. Random developer messages.
9. Optional ambient audio.
10. Timer completion experience.
11. Local preference persistence.
12. Accessibility and performance controls.

The MVP should be complete enough to feel like a real product rather than a prototype.

## Post-MVP Possibilities

These are ideas for later versions, not requirements for the first release.

- Additional environments and seasonal landscapes.
- More environmental characters and discoveries.
- Weather and time-of-day variations.
- Hidden Easter eggs.
- More sophisticated parallax.
- Shareable screenshots of environments.
- Additional timer experiences.
- Customisable environments.
- More elaborate soundscapes.
- Community-submitted environments.
- Optional browser notifications.

Do not implement these until the core experience has been completed and polished.

---

# 12. Explicit Non-Goals

Touch Grass is not intended to become:

- An AI coding assistant.
- An AI usage tracker.
- A Claude or Codex API integration.
- A developer productivity dashboard.
- A task manager.
- A habit tracker.
- A social network.
- A multiplayer game.
- A traditional meditation application.
- A platform requiring registration.

The product should resist feature creep.

Its simplicity is part of its identity.

---

# 13. Success Criteria

The MVP will be considered successful when:

1. A first-time visitor understands the concept almost immediately.
2. A user can enter an environment without creating an account.
3. All four environments are visually distinct.
4. Each environment feels alive through its animations.
5. Users can start and complete a break timer reliably.
6. Users can interact with environmental elements.
7. Audio can be controlled independently.
8. The experience works across desktop and mobile.
9. Animations remain smooth without excessive resource consumption.
10. A user can return to the website and retain their previous preferences.

Qualitative success is equally important:

**Would someone open this website just because they enjoy being there?**

That is the standard the design should aim for.

---

# 14. Development Approach

Development should be broken into deliberate stages.

### Stage 1: Product and Design Foundation

- Establish visual identity.
- Define the shared design system.
- Design the landing experience.
- Design the environment-selection experience.
- Establish the individual visual directions.
- Plan the environmental asset requirements.

### Stage 2: Core Architecture

- Set up the Next.js application.
- Establish the component architecture.
- Implement navigation and transitions.
- Implement local preference persistence.
- Implement the timer system.
- Establish shared interaction controls.

### Stage 3: Environment Development

Build each environment independently.

Each environment should have:
- Its own asset collection.
- Its own scene composition.
- Its own animation system.
- Its own environmental interactions.
- Its own optional audio atmosphere.

### Stage 4: Product Features

- Break timer.
- Random messages.
- Ambient audio.
- Interactive discoveries.
- Return experience.

### Stage 5: Polish

- Mobile responsiveness.
- Animation optimisation.
- Accessibility.
- Performance testing.
- Cross-browser testing.
- Final visual refinement.

### Stage 6: Deployment

Deploy the finished MVP, verify all environments, and test the complete user journey on real devices.

---

# 15. Final Product Definition

Touch Grass is a small, playful, immersive website for developers who need to step away from their screens.

It takes a familiar frustration in the AI-assisted development workflow and turns it into an opportunity to experience something different.

Its identity comes from beautiful environments, expressive visual storytelling, organic animation, small interactions, and developer humour.

There should be no pressure to accomplish anything inside the website.

No metrics to chase.

No tasks to complete.

No notifications demanding attention.

Just a little world to escape into.

**Your AI needs a break. So do you.**


