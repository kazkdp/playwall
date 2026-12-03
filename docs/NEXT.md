# PlayWall handoff

The one Quest test URL is https://kazkdp.github.io/playwall/ . Open it in Quest Browser and look for **PlayWall · Wall 01**. Do not send the private candidate or SDK lab as alternate builds for wall testing. The lab remains an internal diagnostic page.

- Adults first, in clear space. Pinch the green handle to move; tap size, turn or Face Me to adjust; tap **Set Wall** to lock. Hold **Hold to Edit** for five seconds to unlock.
- A saved spatial anchor is only used when the device returns a valid pose. Unsupported persistence still allows session-only placement. The wall is hidden through tracking loss; a saved location that cannot be restored opens as an explicitly unlocked setup, not as a relocated locked wall.
- Next: physical Quest feedback on whether movement, release, size, turn and setting work. If **Wall Saved** appears, exit and reopen once to verify restoration. Do not claim headset results from CI.
- Keep IWSDK 1.2.0. Development branches remain normal practice. The owner explicitly approved this wall publication to main; do not treat it as blanket permission for later main publications.
