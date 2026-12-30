/** How many of the last stories are tried in every column. 3 columns and 8 stories are 6561 ways. */
const TRIED = 8;

/**
 * Chooses a column for each story, so that all columns end at almost the same height.
 *
 * Each story first goes into the shortest column. Then no column is shorter than the longest one by
 * more than one story. After that, every place for the last stories is tried, and the most even one that
 * keeps this rule wins.
 * A later story that would stand clearly above an earlier one costs something, so the order stays readable.
 */
export function balance(heights: number[], columns: number): number[] {
  const place: number[] = [];
  const ends = Array<number>(columns).fill(0);
  const lowest = Array<number>(columns).fill(0); // height of the last story in each column
  const fixed = Math.max(Math.min(columns, heights.length), heights.length - TRIED);
  let last = 0,
    jumps = 0;
  for (let i = 0; i < fixed; i++) {
    const column = ends.indexOf(Math.min(...ends));
    last = ends[column];
    place.push(column);
    ends[column] += heights[i];
    lowest[column] = heights[i];
  }
  let best = Infinity,
    result = place;
  const trying = [...place];
  const walk = (i: number, top: number) => {
    if (i === heights.length) {
      const longest = Math.max(...ends);
      const difference = longest - Math.min(...ends);
      const cost = difference + 0.15 * jumps;
      if (cost < best - 0.5 && difference <= lowest[ends.indexOf(longest)]) {
        best = cost;
        result = [...trying];
      }
      return;
    }
    for (let column = 0; column < columns; column++) {
      const start = ends[column],
        above = lowest[column],
        jump = Math.max(0, top - start);
      trying[i] = column;
      ends[column] += heights[i];
      lowest[column] = heights[i];
      jumps += jump;
      walk(i + 1, start);
      jumps -= jump;
      ends[column] = start;
      lowest[column] = above;
    }
  };
  walk(fixed, last);
  return result;
}

/** False when a column is shorter than the longest one by more than the last story of that one. */
export function balanced(heights: number[], place: number[], columns: number) {
  const ends = Array<number>(columns).fill(0);
  const lastStory = Array<number>(columns).fill(0);
  heights.forEach((height, i) => {
    ends[place[i]] += height;
    lastStory[place[i]] = height;
  });
  const longest = Math.max(...ends);
  return longest - Math.min(...ends) <= lastStory[ends.indexOf(longest)] + 1;
}

/**
 * How many stories stand alone in their column. With 4 stories in 3 columns, one column has two stories and the others only one.
 * The single ones are shown taller, with the picture above the text, so that the columns still end together.
 */
export function tallStories(count: number, columns: number) {
  if (columns < 2) return 0;
  return count <= columns ? count : (columns - (count % columns)) % columns;
}
