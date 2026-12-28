const { ok = false, error = null, stories = null } = $input.first().json;
return [{ json: { ok, error: ok ? null : error ?? 'Gemini was not called: daily limit reached or not available', stories } }];
