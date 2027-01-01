import os
import httpx

SPENDSIGHT_API = os.getenv(
    "SPENDSIGHT_API",
    "http://localhost:8000/mcp"
)


class SpendSightClient:

    def __init__(self):
        self.client = httpx.AsyncClient(
            base_url=SPENDSIGHT_API
        )

    async def get_jobs_by_status(self, status: str):
        response = await self.client.get(
            "/job_status",
            params={
                "processing_status": status
            }
        )

        response.raise_for_status()

        return response.json()


    async def retry_job(self, job_id: str):
        response = await self.client.post(
            "/retry_job",
            json={
                "job_id": job_id
            }
        )

        response.raise_for_status()

        return response.json()