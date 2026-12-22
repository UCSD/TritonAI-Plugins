# n8n Form Triggers

Follow these steps before submitting inputs to a workflow with a Form Trigger:

1. Show the fields from `n8n.open_workflow_form` in chat. Preview keys such as `field-0` are
   private to the form.
2. Inspect the published Form Trigger in `n8n.get_workflow_details`, including hidden fields and
   fixed values.
3. Map field keys by trigger version:
   - Version 2.4 and newer: use `fieldName` when present, otherwise use the field label.
   - Earlier versions: prefer the field label.
4. If you cannot confirm the published version, field mapping, defaults, or input types, direct the
   user to the native n8n form instead of guessing.
5. Otherwise confirm the target environment, exact values, and trigger name with the user, then pass
   the exact trigger name and `inputs.formData` to a separately approved production
   `n8n.execute_workflow` call.
