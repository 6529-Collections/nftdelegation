"""Negative controls for the validation tools."""
import hashlib
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import check_coverage
import check_symbolic
import predicates
import registry_suite


class EvidenceTest(unittest.TestCase):
    def test_coverage_pins_denominators(self):
        report = ""
        for path, floors in check_coverage.FLOORS.items():
            report += f"SF:{path}\n"
            for key, (total, _) in zip(("L", "FN", "BR"), floors):
                report += f"{key}F:{total}\n{key}H:{total}\n"
            report += "end_of_record\n"
        check_coverage.check(report)
        for invalid in (report.replace("560", "1"), report.replace("LH:560", "LH:500"), report + report, ""):
            with self.assertRaises(SystemExit):
                check_coverage.check(invalid)

    def test_no_empty_or_partial_symbolic_run(self):
        rows = [dict(name=f"{name}()", num_paths=[n, n, 0], num_bounded_loops=0, num_models=0, exitcode=0)
                for name, n in check_symbolic.MIN_SUCCESS.items()]
        report = dict(exitcode=0, test_results={"suite": rows})
        check_symbolic.check(report)
        for override in ({"num_paths": [3, 0, 0]}, {"num_paths": [4, 3, 1]}, {"num_bounded_loops": 1},
                         {"num_models": 1}, {"exitcode": 1}, {"name": "different()"}):
            with patch.dict(rows[0], override), self.assertRaises(SystemExit):
                check_symbolic.check(report)
        rows.pop()
        with self.assertRaises(SystemExit):
            check_symbolic.check(report)

    def test_predicates_skip_loop_and_comment(self):
        source = "if (a == b || c > 0) { // d < 3\n for (; i < n;) {}\n"
        changes = list(predicates.inventory(source))
        self.assertEqual(len(changes), 3)
        record = dict(cases=["testExample"], sourceSha256=hashlib.sha256(source.encode()).hexdigest(),
                      detected={changes[0][0]: "testExample"}, survivors=[key for key, _ in changes[1:]], excluded={})
        predicates.check_inventory(source, changes, record)
        with self.assertRaises(SystemExit):
            predicates.check_inventory(source, changes[:-1], record)

    def test_duplicate_edits_do_not_raise_score(self):
        result = predicates.score([("a", "same", []), ("b", "new", ["testA"]),
                                   ("c", "new", ["testC"]), ("d", "last", [])], "same")
        self.assertEqual(result, dict(detected={"b": "testA"}, survivors=["d"], excluded={"a": "original", "c": "b"}))

    def test_infrastructure_failure_is_not_a_detection(self):
        for cases, failed in [([], {}), (["testA"], {"testA": "EvmError: OutOfGas"}), (["testB"], {})]:
            with self.assertRaises(SystemExit):
                predicates.detections(cases, failed, ["testA"])

    def test_baseline_rejects_unexpected_execution(self):
        for name, status, code in [("setUp", "Failure", 1), ("testA", "Skipped", 0), ("testA", "Success", 1)]:
            data = {"suite": {"test_results": {f"{name}()": {"status": status, "reason": "setup"}}}}
            result = SimpleNamespace(returncode=code, stdout=json.dumps(data).encode())
            with patch("subprocess.run", return_value=result), self.assertRaises(SystemExit):
                registry_suite.run(Path("."))


if __name__ == "__main__":
    unittest.main()
