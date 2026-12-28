# Test seat only. The argument must name the locally reviewed Python image.
ARG PLAYER_IMAGE=expedition-policy:local
FROM ${PLAYER_IMAGE}
COPY --chmod=0444 faults.py ./
CMD ["python","faults.py"]
