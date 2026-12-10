const springs = {
    entrance: { stiffness: 260, damping: 26, mass: 1, duration: 540, overshoot: false },
    turn: { stiffness: 180, damping: 18, mass: 1.1, duration: 680, overshoot: true },
    press: { stiffness: 400, damping: 28, mass: 1, duration: 300, overshoot: false },
};
export const stagger = 66;
function sample(name) {
    const { stiffness, damping, mass, duration, overshoot } = springs[name];
    const resistance = damping / (2 * mass);
    const frequency = Math.sqrt(stiffness / mass - resistance ** 2);
    const steps = Math.ceil(duration * .06);
    return Array.from({ length: steps + 1 }, (_, index) => {
        if (index === steps)
            return 1;
        const seconds = (duration / 1000) * index / steps;
        const weight = 1 - Math.exp(-resistance * seconds) * (Math.cos(frequency * seconds) + resistance / frequency * Math.sin(frequency * seconds));
        return overshoot ? weight : Math.min(1, weight);
    });
}
const samples = { entrance: sample("entrance"), turn: sample("turn"), press: sample("press") };
export function springEasing(name) {
    return `linear(${samples[name].map((weight) => weight.toFixed(4)).join(", ")})`;
}
export function animateSpring(element, name, frame, id, delay = 0) {
    return element.animate(samples[name].map(frame), { id, duration: springs[name].duration, delay, fill: "backwards" });
}
