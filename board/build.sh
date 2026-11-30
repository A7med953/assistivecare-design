#!/bin/sh
# Rebuild index.html from parts in fixed order.
cd "$(dirname "$0")/parts" && cat 01-intro.html 02-watch.html 03-parent.html 04-bot.html 03b-parent-web.html 05-web.html 06-ai.html > ../index.html
