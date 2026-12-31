export type NameForm = "name" | "id";

/**
 * Replaces each private first name in `text`. The replacement carries the name's place in `names`.
 * In a friendly name ("name") the name must be a whole word, and it becomes "Person 2".
 * In an entity id ("id") the name must be a whole part between dots and underscores, and it becomes "person_2".
 * The recorder uses this, so that no fixture holds a person's first name.
 */
export function replacePrivateNames(text: string, names: string[], form: NameForm): string {
  return names.reduce((replaced, name, index) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (form === "id") {
      return replaced.replace(new RegExp(`(^|[._])${escaped}(?=$|[._])`, "gi"), `$1person_${index + 1}`);
    }
    return replaced.replace(new RegExp(`\\b${escaped}\\b`, "gi"), `Person ${index + 1}`);
  }, text);
}
