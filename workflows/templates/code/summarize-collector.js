const results = $input.all().map((item) => item.json);
return [
  {
    json: {
      sources: results.length,
      new_articles: results.reduce((sum, result) => sum + result.saved, 0),
      failed_sources: results
        .filter((result) => result.error)
        .map((result) => `${result.source_id}: ${result.error}`),
    },
  },
];
