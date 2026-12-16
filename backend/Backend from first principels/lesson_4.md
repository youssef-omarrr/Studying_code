# Lesson 4: Why first principles

## The premise
Frameworks and tools change every few years; the layers underneath (network, OS, processes, database, storage) barely move. Learn those and every framework becomes a variation on the same theme.

## Seeing the big picture
You stop seeing "magic". When a page is slow or a deploy fails, you can trace the path (DNS, firewall, proxy, app, DB) and know where to look, instead of guessing at the framework level.

## Faster onboarding
In a new codebase you recognize the pieces (routing, middleware, request handling, storage) because you have seen what they wrap. Less time decoding conventions, more time reading intent.

## Faster in new projects
Starting from scratch you know the minimum a backend needs, so you skip the tool shopping and go straight to a structure that works.

## Choosing the right tool for the right job
Knowing what each layer actually does is what makes a choice meaningful: a queue vs a cron job, a cache vs an index, a proxy vs an app-level rewrite. Without the fundamentals the choice is fashion.
