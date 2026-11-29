Deno.serve(async (req) => {
  return Response.json({ error: 'probe', headers: [...req.headers.keys()], method: req.method, secretSet: !!Deno.env.get('AUTOMATION_SECRET') }, { status: 401 });
});
