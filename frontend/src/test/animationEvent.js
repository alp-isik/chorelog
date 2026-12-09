// Runs before setup.js, so before React loads. jsdom has no AnimationEvent,
// and without it React listens for the old "webkitAnimationEnd" name, so
// fireEvent.animationEnd never reaches onAnimationEnd.
globalThis.AnimationEvent ??= class AnimationEvent extends Event {}
