"""AWS CDK app entrypoint for TripMate."""

import os
import aws_cdk as cdk

from stacks.api_lambda_stack import ApiLambdaStack

app = cdk.App()
ApiLambdaStack(
    app,
    "TripMateApiStack",
    env=cdk.Environment(
        region=os.getenv("AWS_REGION", "ap-south-2"),
    ),
)
app.synth()
