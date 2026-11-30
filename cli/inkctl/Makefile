# The one task entry point: `make validate` is the gate before a commit, and CI runs the same target.
# The text and DRY checks are the repository's root copies, run by their path (#624).
.PHONY: validate

validate:
	python3 ../../scripts/text_check.py
	python3 ../../scripts/dry_check.py --root .
	bash scripts/run_suites.sh
