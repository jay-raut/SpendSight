import sys
import json
from pyspark.sql import SparkSession

spark = SparkSession.builder \
    .appName("CSVParser") \
    .getOrCreate()

if len(sys.argv) < 2:
    print("Missing job payload")
    sys.exit(1)

job_payload = sys.argv[1]

try:
    job = json.loads(job_payload)
except Exception:
    print("Invalid JSON payload:")
    print(job_payload)
    sys.exit(1)

print("==============================")
print("Spark Job Received")
print("==============================")

for key, value in job.items():
    print(f"{key}: {value}")

print("==============================")

spark.stop()

