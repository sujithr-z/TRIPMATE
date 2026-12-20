"""AWS CDK stack: FastAPI Lambda + HTTP API Gateway + DynamoDB + S3 + Bedrock IAM."""

import os
from aws_cdk import (
    CfnOutput,
    Duration,
    RemovalPolicy,
    Stack,
    aws_apigatewayv2 as apigw,
    aws_apigatewayv2_integrations as integrations,
    aws_dynamodb as dynamodb,
    aws_iam as iam,
    aws_lambda as _lambda,
    aws_s3 as s3,
)
from constructs import Construct


class ApiLambdaStack(Stack):
    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        bedrock_model_id = os.getenv("BEDROCK_MODEL_ID", "in.anthropic.claude-sonnet-5")
        cors_origins = os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000").split(",")
        clean_origins = [o.strip() for o in cors_origins if o.strip()]

        # DynamoDB tables per docs/architecture.md
        trips_table = dynamodb.Table(
            self,
            "TripsTable",
            partition_key=dynamodb.Attribute(name="trip_id", type=dynamodb.AttributeType.STRING),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            removal_policy=RemovalPolicy.RETAIN,
        )

        bookings_table = dynamodb.Table(
            self,
            "BookingsTable",
            partition_key=dynamodb.Attribute(name="booking_id", type=dynamodb.AttributeType.STRING),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            removal_policy=RemovalPolicy.RETAIN,
        )

        assets_table = dynamodb.Table(
            self,
            "DestinationAssetsTable",
            partition_key=dynamodb.Attribute(name="destination_id", type=dynamodb.AttributeType.STRING),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            removal_policy=RemovalPolicy.RETAIN,
        )

        # S3 bucket for destination 3D scenes & media assets
        assets_bucket = s3.Bucket(
            self,
            "DestinationAssetsBucket",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            encryption=s3.BucketEncryption.S3_MANAGED,
            enforce_ssl=True,
            removal_policy=RemovalPolicy.RETAIN,
        )

        # FastAPI Lambda (note: inject external API keys via Secrets Manager or env at deploy time;
        # the Ollama fallback and local RAG store are local-runtime features only)
        api_fn = _lambda.Function(
            self,
            "TripMateApiFunction",
            runtime=_lambda.Runtime.PYTHON_3_12,
            handler="app.main.handler",
            code=_lambda.Code.from_asset(
                "../../backend",
                exclude=[
                    ".env",
                    ".env.*",
                    ".venv/**",
                    "tests/**",
                    "**/__pycache__/**",
                    ".pytest_cache/**",
                    "*.pyc",
                ],
            ),
            timeout=Duration.seconds(30),
            memory_size=512,
            environment={
                "BEDROCK_ENABLED": os.getenv("BEDROCK_ENABLED", "true"),
                "BEDROCK_MODEL_ID": bedrock_model_id,
                "OLLAMA_MODEL": os.getenv("OLLAMA_MODEL", "llama3.2:3b"),
                "OLLAMA_BASE_URL": os.getenv("OLLAMA_BASE_URL", "http://localhost:11434/v1"),
                "OPEN_METEO_BASE_URL": os.getenv("OPEN_METEO_BASE_URL", "https://api.open-meteo.com"),
                "WIKIMEDIA_API_BASE_URL": os.getenv(
                    "WIKIMEDIA_API_BASE_URL", "https://en.wikipedia.org/api/rest_v1"
                ),
                "OVERPASS_API_BASE_URL": os.getenv(
                    "OVERPASS_API_BASE_URL", "https://overpass-api.de/api/interpreter"
                ),
                "TRIPS_TABLE_NAME": trips_table.table_name,
                "BOOKINGS_TABLE_NAME": bookings_table.table_name,
                "ASSETS_TABLE_NAME": assets_table.table_name,
                "ASSETS_BUCKET_NAME": assets_bucket.bucket_name,
                "CORS_ALLOW_ORIGINS": ",".join(clean_origins),
            },
        )

        # Least-privilege grants
        trips_table.grant_read_write_data(api_fn)
        bookings_table.grant_read_write_data(api_fn)
        assets_table.grant_read_write_data(api_fn)
        assets_bucket.grant_read_write(api_fn)

        api_fn.add_to_role_policy(
            iam.PolicyStatement(
                actions=["bedrock:InvokeModel", "bedrock:Converse"],
                resources=[
                    f"arn:aws:bedrock:{self.region}:{self.account}:inference-profile/{bedrock_model_id}",
                    f"arn:aws:bedrock:{self.region}::foundation-model/*",
                ],
            )
        )

        http_api = apigw.HttpApi(
            self,
            "TripMateHttpApi",
            cors_preflight=apigw.CorsPreflightOptions(
                allow_origins=clean_origins,
                allow_methods=[apigw.CorsHttpMethod.ANY],
                allow_headers=["Content-Type", "Authorization"],
            ),
        )

        http_api.add_routes(
            path="/{proxy+}",
            methods=[apigw.HttpMethod.ANY],
            integration=integrations.HttpLambdaIntegration("LambdaIntegration", api_fn),
        )

        CfnOutput(self, "ApiUrl", value=http_api.api_endpoint)
        CfnOutput(self, "TripsTableName", value=trips_table.table_name)
        CfnOutput(self, "BookingsTableName", value=bookings_table.table_name)
        CfnOutput(self, "AssetsBucketName", value=assets_bucket.bucket_name)
