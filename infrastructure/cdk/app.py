"""AWS CDK app entrypoint for TripMate."""

import os
import sys
from pathlib import Path

# Add the infrastructure/ directory to the path so `stacks` package is importable
# whether CDK is run from infrastructure/cdk/ or infrastructure/.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import aws_cdk as cdk

from stacks.api_lambda_stack import ApiLambdaStack

app = cdk.App()
ApiLambdaStack(
    app,
    "TripMateApiStack",
    env=cdk.Environment(
        region=os.getenv("AWS_REGION", "ap-south-1"),
    ),
)
app.synth()
